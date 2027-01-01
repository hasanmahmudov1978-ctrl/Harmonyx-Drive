package app.harmonyx.drive;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;
class Extras {
 final MainActivity a;
 volatile String traffic="",fuel="";
 Extras(MainActivity activity){a=activity;}
 void toast(String msg){a.runOnUiThread(()->Toast.makeText(a,msg,Toast.LENGTH_LONG).show());}
 void configure(){
  LinearLayout layout=new LinearLayout(a);layout.setOrientation(1);layout.setPadding(35,18,35,18);
  EditText first=new EditText(a),second=new EditText(a);
  for(EditText f:new EditText[]{first,second}){f.setInputType(129);f.setSingleLine();layout.addView(f);}
  first.setHint("TomTom API");second.setHint("Tankerkönig API");
  new AlertDialog.Builder(a).setTitle("Ключи на один сеанс").setView(layout)
   .setMessage("Для пробок TomTom получает точки маршрута. Для цен АЗС в Германии Tankerkönig получает район поиска. Условия и лимиты зависят от аккаунта. Пустое поле оставляет ключ.")
   .setPositiveButton("Применить",(d,w)->{
    String t=first.getText().toString().trim(),f=second.getText().toString().trim();
    if((!t.isEmpty()&&(!t.matches("[a-zA-Z0-9_-]{16,100}")||t.startsWith("sk-")))||(!f.isEmpty()&&!f.matches("[a-fA-F0-9-]{36}"))){toast("Проверь ключи");return;}
    if(!t.isEmpty())traffic=t;if(!f.isEmpty())fuel=f;
   }).setNeutralButton("Забыть оба",(d,w)->{traffic="";fuel="";}).setNegativeButton("Отмена",null).show();
 }
 static JSONObject point(double lat,double lon)throws Exception{
  if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw new IOException();
  return new JSONObject().put("lat",lat).put("lon",lon);
 }
 String url(Uri u)throws Exception{
  String type=u.getQueryParameter("type");
  if("events".equals(type)){
   String road=u.getQueryParameter("road"),kind=u.getQueryParameter("kind");
   if(!road.matches("A[0-9]{1,3}")||!kind.matches("warning|roadworks"))throw new IOException();
   return "https://verkehr.autobahn.de/o/autobahn/"+road+"/services/"+kind;
  }
  JSONObject p=point(Double.parseDouble(u.getQueryParameter("lat")),Double.parseDouble(u.getQueryParameter("lon")));
  String lat=p.getString("lat"),lon=p.getString("lon");
  if("weather".equals(type))return "https://api.open-meteo.com/v1/forecast?latitude="+lat+"&longitude="+lon+"&current=temperature_2m,weather_code,wind_speed_10m";
  if("fuel".equals(type)&&!fuel.isEmpty())return "https://creativecommons.tankerkoenig.de/json/list.php?lat="+lat+"&lng="+lon+"&rad=10&sort=dist&type=all&apikey="+Uri.encode(fuel);
  JSONArray pts=new JSONArray().put(p);
  JSONArray via=new JSONArray(u.getQueryParameter("via"));if(via.length()>5)throw new IOException();
  for(int i=0;i<via.length();i++)pts.put(point(via.getJSONArray(i).getDouble(0),via.getJSONArray(i).getDouble(1)));
  pts.put(point(Double.parseDouble(u.getQueryParameter("y")),Double.parseDouble(u.getQueryParameter("x"))));
  JSONObject prefs=new JSONObject();String opts="";
  for(String k:new String[]{"highways","tolls","ferry"})if("1".equals(u.getQueryParameter(k))){
   prefs.put("use_"+k,0);opts+="&avoid="+(k.equals("tolls")?"tollRoads":k.equals("highways")?"motorways":"ferries");
  }
  if("traffic".equals(type)&&!traffic.isEmpty()){
   StringJoiner path=new StringJoiner(":");
   for(int i=0;i<pts.length();i++){JSONObject v=pts.getJSONObject(i);path.add(v.getDouble("lat")+","+v.getDouble("lon"));}
   return "https://api.tomtom.com/routing/1/calculateRoute/"+path+"/json?traffic=true&routeType=fastest&instructionsType=text&language=ru-RU&maxAlternatives="+(pts.length()==2?2:0)+opts+"&key="+Uri.encode(traffic);
  }
  if(!"route".equals(type))throw new IOException();
  JSONObject obj=new JSONObject().put("locations",pts).put("costing","auto").put("costing_options",new JSONObject().put("auto",prefs))
   .put("alternates",pts.length()==2?2:0).put("format","osrm").put("shape_format","geojson").put("language","ru-RU").put("units","kilometers");
  return "https://valhalla1.openstreetmap.de/route?json="+Uri.encode(obj.toString());
 }
 void importMap(Uri u){
  new Thread(()->{
   File tmp=null;
   try{
    String name="region";
    try(android.database.Cursor c=a.getContentResolver().query(u,null,null,null,null)){
     if(c!=null&&c.moveToFirst())name=c.getString(c.getColumnIndexOrThrow("_display_name")).replaceAll("(?i)[.]map$","").replaceAll("[^a-zA-Z0-9_-]","_");
    }
    tmp=File.createTempFile("import",".tmp",a.getFilesDir());
    try(InputStream in=a.getContentResolver().openInputStream(u);OutputStream out=new FileOutputStream(tmp)){
     byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
    }
    new org.mapsforge.map.reader.MapFile(tmp).close();
    File dst=new File(a.getFilesDir(),name+".map");
    if(dst.exists()||!tmp.renameTo(dst))throw new IOException();
    toast("Карта добавлена");a.runOnUiThread(this::maps);
   }catch(Exception e){if(tmp!=null)tmp.delete();toast("Нужен новый файл Mapsforge .map и свободная память");}
  }).start();
 }
 void maps(){
  ArrayList<String> files=new ArrayList<>(Arrays.asList(a.fileList()));files.removeIf(n->!n.endsWith(".map"));Collections.sort(files);
  files.add("＋ Импорт файла .map");files.add("Скачать карту Европы или Германии");
  new AlertDialog.Builder(a).setTitle("Офлайн-карты · Mapsforge").setItems(files.toArray(new String[0]),(d,i)->{
   try{
    if(i==files.size()-1)a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://download.mapsforge.org/maps/v5/europe/")));
    else if(i==files.size()-2)a.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),77);
    else a.startActivity(new Intent(a,OfflineActivity.class).putExtra("file",files.get(i)));
   }catch(Exception e){toast("Не удалось открыть карту");}
  }).show();
 }

 private volatile String deep="",claude="";
 private boolean thinking;
 void ask(Uri uri){
  if(thinking)return;
  String question=uri.getQueryParameter("q");
  if(question==null||question.trim().isEmpty()||question.length()>700)return;
  boolean anthropic="Claude".equals(uri.getQueryParameter("model"));
  String service=anthropic?"Claude":"DeepSeek";
  EditText field=new EditText(a);field.setInputType(129);field.setSingleLine();
  field.setHint((anthropic?claude:deep).isEmpty()?"Ключ API "+service:"Ключ сохранён до выхода");
  new AlertDialog.Builder(a).setTitle("Harmonyx AI · "+service).setView(field)
   .setMessage("Только этот текст будет отправлен через платный API. Координаты автоматически не добавляются.\n\n"+question)
   .setNegativeButton("Отмена",null).setNeutralButton("Забыть ключи",(d,w)->{deep="";claude="";})
   .setPositiveButton("Отправить",(d,w)->{
    String key=field.getText().toString().trim();
    if(key.isEmpty())key=anthropic?claude:deep;
    if(!key.matches(anthropic?"sk-ant-[a-zA-Z0-9_-]{20,}":"sk-[a-fA-F0-9]{32}")){toast("Проверь ключ "+service);return;}
    if(anthropic)claude=key;else deep=key;
    thinking=true;toast("Запрос отправляется…");
    final String token=key;
    new Thread(()->{
     String answer;
     try{
      String url=anthropic?"https://api.anthropic.com/v1/chat/completions":"https://api.deepseek.com/chat/completions";
      java.net.HttpURLConnection c=(java.net.HttpURLConnection)new java.net.URL(url).openConnection();
      try{
       c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(60000);
       c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
       c.setRequestProperty("Authorization","Bearer "+token);
       JSONObject body=new JSONObject().put("model",anthropic?"claude-sonnet-5-6":"deepseek-flash").put("max_tokens",900)
        .put("messages",new JSONArray().put(new JSONObject().put("role","user").put("content","Помоги спланировать поездку. Ответь кратко. У тебя нет доступа к месту, трафику и карте. Не давай указаний по манёврам. "+question)));
       try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes("UTF-8"));}
       try(java.io.BufferedReader in=new java.io.BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
        StringBuilder text=new StringBuilder();String row;while((row=in.readLine())!=null)text.append(row);
        answer=new JSONObject(text.toString()).getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content");
       }
      }finally{c.disconnect();}
     }catch(Exception e){answer="Нет ответа. Проверь подключение, модель и ключ.";}
     final String result=answer;
     a.runOnUiThread(()->{thinking=false;if(!a.isDestroyed())a.js("aiResponse("+JSONObject.quote(result)+")");});
    }).start();
   }).show();
 }
}
