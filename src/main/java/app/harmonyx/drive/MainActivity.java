package app.harmonyx.drive;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import android.net.Uri;
import android.webkit.*;
import android.view.*;
import android.graphics.Color;
import java.io.*;
import java.net.*;
import java.util.*;

public class MainActivity extends Activity implements LocationListener {
 private static final String SITE="https://drive.harmonyx.invalid/";
 private WebView web;
 private final Extras extras=new Extras(this);
 private void pip(){
  try{if(enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new android.util.Rational(16,9)).build())){visible=true;listen();}}
  catch(Exception e){extras.toast("Режим картинки в картинке недоступен");}
 }
 public void onPictureInPictureModeChanged(boolean mode,android.content.res.Configuration config){
  super.onPictureInPictureModeChanged(mode,config);
  js("document.body.classList.toggle('pip',"+mode+");map.invalidateSize()");
 }
 protected void onStop(){gps.removeUpdates(this);visible=false;js("gpsStatus('GPS на паузе')");super.onStop();}
 
 private LocationManager gps;
 private boolean ready,visible;
 private long lastSearch,lastRoute,lastRoad,lastPoi;
 private android.speech.tts.TextToSpeech speech;
 private boolean voice;
 private void toggleVoice(){
  if(voice){voice=false;speech.stop();js("voiceState(false,'Голос выключен')");return;}
  if(speech!=null){speech.shutdown();speech=null;}
  speech=new android.speech.tts.TextToSpeech(this,result->runOnUiThread(()->{
   if(speech==null)return;
   if(result==0){
    for(android.speech.tts.Voice v:speech.getVoices()==null?Collections.<android.speech.tts.Voice>emptySet():speech.getVoices()){
     if(!v.isNetworkConnectionRequired()&&v.getLocale().getLanguage().equals("ru")&&!v.getFeatures().contains("notInstalled")&&speech.setVoice(v)==0){
      voice=true;js("voiceState(true,'Голос включён')");say("Голосовые подсказки включены");return;
     }
    }
   }
   js("voiceState(false,'Установи русский голос в настройках синтеза речи Android')");
  }));
 }
 private void say(String text){
  if(voice&&visible&&text!=null&&text.length()<=240)speech.speak(text,android.speech.tts.TextToSpeech.QUEUE_ADD,null,"drive"+SystemClock.uptimeMillis());
 }
 private static final String FINE=android.Manifest.permission.ACCESS_FINE_LOCATION;
 void js(String s){if(ready) web.evaluateJavascript(s,null);}
 protected void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  getWindow().setStatusBarColor(Color.rgb(13,40,44));
  getWindow().setNavigationBarColor(Color.rgb(13,40,44));
  gps=(LocationManager)getSystemService(LOCATION_SERVICE);
  web=new WebView(this);
  setContentView(web);
  WebSettings w=web.getSettings();
  w.setUseWideViewPort(true);w.setLoadWithOverviewMode(false);
  w.setJavaScriptEnabled(true);w.setDomStorageEnabled(true);
  w.setAllowFileAccess(false);w.setAllowContentAccess(false);
  w.setUserAgentString(w.getUserAgentString()+" HarmonyxDrive/0.3 (app.harmonyx.drive)");
  web.addJavascriptInterface(new Object(){
   @JavascriptInterface public void savePath(String text){
    if(text.length()>4000000||!text.matches("[0-9.,E+e\n-]*"))return;
    try(FileOutputStream file=openFileOutput("route.csv",0)){file.write(text.getBytes("UTF-8"));}catch(Exception ignored){}
   }
  },"Offline");
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    String u=r.getUrl().toString();
    if(u.equals("https://www.openstreetmap.org/copyright")&&r.hasGesture()){
     try{startActivity(new Intent(Intent.ACTION_VIEW,r.getUrl()));}catch(Exception ignored){}
    }
    return true;
   }
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
    Uri uri=req.getUrl();
    if("https".equals(uri.getScheme())&&"tile.openstreetmap.org".equals(uri.getHost()))return null;
    try{
     if(!uri.toString().startsWith(SITE))throw new IOException();
     String path=uri.getPath().substring(1);
     if(path.equals("voice")||path.equals("say")){
      runOnUiThread(()->{if(path.equals("voice"))toggleVoice();else say(uri.getQueryParameter("msg"));});
      return json("{}".getBytes("UTF-8"));
     }
     if(path.matches("keys|maps|pip|auto")){
      if(path.equals("auto")){
       String data=uri.getQueryParameter("places");
       if(data!=null&&data.length()<4096)getSharedPreferences("auto",0).edit().putString("places",data).apply();
      }else runOnUiThread(()->{if(path.equals("keys"))extras.configure();else if(path.equals("maps"))extras.maps();else pip();});
      return json("{}".getBytes("UTF-8"));
     }
     if(path.equals("assistant")){
      runOnUiThread(()->extras.ask(uri));
      return json("{}".getBytes("UTF-8"));
     }
     if(path.equals("mic")){
      runOnUiThread(()->{
       if(getPreferences(0).getBoolean("mic",false)){recognize();return;}
       new AlertDialog.Builder(MainActivity.this).setTitle("Голосовой ввод")
        .setMessage("Откроется системное распознавание речи. В зависимости от настроек телефона запись может быть отправлена поставщику распознавания. Адреса передаются Nominatim.")
        .setPositiveButton("Продолжить",(d,i)->{getPreferences(0).edit().putBoolean("mic",true).apply();recognize();})
        .setNegativeButton("Отмена",null).show();
      });
      return json("{}".getBytes("UTF-8"));
     }
     if(path.equals("gps")){
      runOnUiThread(()->permission());
      return json("{}".getBytes("UTF-8"));
     }
     if(path.equals("api"))return json(request(uri));
     if(!Arrays.asList("index.html","leaflet.css","leaflet.js","drive.js","plus.js","plus.css","routing.js","style.css","logic.js","LICENSE.txt").contains(path))throw new IOException();
     String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".txt")?"text/plain":"text/html";
     return new WebResourceResponse(mime,"UTF-8",getAssets().open(path));
    }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",503,"Unavailable",null,new ByteArrayInputStream(new byte[0]));}
   }
   public void onPageFinished(WebView v,String url){if(url.equals(SITE+"index.html")){ready=true;listen();}}
  });
  if(getPreferences(0).getBoolean("online3",false)) open();
  else new AlertDialog.Builder(this).setTitle("Harmonyx Drive · тестовая версия")
   .setMessage("Для карт и лимитов OpenStreetMap и Overpass получают район поездки. Поиск передаёт адрес в Nominatim, маршрут передаёт точки в Valhalla. Для погоды Open-Meteo получает выбранные точки. Для событий Autobahn получает номер дороги. GPS работает на экране и в мини-окне. История и избранное хранятся на телефоне. Карты .map можно открыть офлайн.\n\nДанные могут быть неполными. Следуй знакам и настраивай маршрут до поездки. Предупреждений о камерах нет.")
   .setCancelable(false).setPositiveButton("Продолжить",(d,i)->{getPreferences(0).edit().putBoolean("online3",true).apply();open();})
   .setNegativeButton("Выйти",(d,i)->finish()).show();
 }
 private void recognize(){
  Intent i=new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
  i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
  i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE,"ru-RU");
  i.putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
  i.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT,"Из Берлина в Гамбург или До вокзала Берлин");
  try{startActivityForResult(i,42);}catch(ActivityNotFoundException e){js("message('Распознавание речи недоступно на устройстве')");}
 }
 protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  if(code==77&&result==RESULT_OK&&data!=null){extras.importMap(data.getData());return;}
  if(code!=42||result!=RESULT_OK||data==null)return;
  ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
  if(words!=null&&!words.isEmpty())js("spoken("+org.json.JSONObject.quote(words.get(0))+")");
 }
 private void open(){web.loadUrl(SITE+"index.html");}
 private WebResourceResponse json(byte[] data){
  return new WebResourceResponse("application/json","UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data));
 }
 private static double coord(Uri u,String key,double max)throws IOException{
  double d=Double.parseDouble(u.getQueryParameter(key));
  if(!Double.isFinite(d)||Math.abs(d)>max)throw new IOException();
  return d;
 }
 private byte[] request(Uri u)throws Exception{
  String url;
  long now=SystemClock.elapsedRealtime();
  synchronized(this){
   switch(u.getQueryParameter("type")){
    case "search":
     if(now-lastSearch<1200)throw new IOException();
     lastSearch=now;
     String cc=u.getQueryParameter("countries"),q=u.getQueryParameter("q");
     if(!cc.matches("[a-z]{2}(,[a-z]{2}){0,49}")||q.length()>150)throw new IOException();
     url="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes="+cc+"&q="+Uri.encode(q);break;
    case "route":case "traffic":
     if(now-lastRoute<1000)throw new IOException();
     lastRoute=now;
    case "fuel":case "weather":case "events":
     url=extras.url(u);break;
    case "poi":
     if(now-lastPoi<5000)throw new IOException();
     lastPoi=now;
     String circle="(around:3000,"+coord(u,"lat",90)+","+coord(u,"lon",180)+")";
     String poi="[out:json][timeout:20];(nwr"+circle+"[amenity~\"^(fuel|charging_station|parking|toilets|restaurant|fast_food|cafe|hospital|clinic|pharmacy|police|atm|bank|car_wash|drinking_water|bus_station)$\"];nwr"+circle+"[tourism~\"^(hotel|motel|camp_site|attraction|viewpoint|museum)$\"];nwr"+circle+"[shop~\"^(supermarket|car_repair|tyres|convenience)$\"];nwr"+circle+"[highway~\"^(rest_area|services)$\"];nwr"+circle+"[railway=station];nwr"+circle+"[aeroway=aerodrome];);out center;";
     url="https://overpass-api.de/api/interpreter?data="+Uri.encode(poi);break;
    case "roads":
     if(now-lastRoad<55000)throw new IOException();
     lastRoad=now;
     String query="[out:json][timeout:18];way(around:1850,"+coord(u,"lat",90)+","+coord(u,"lon",180)+")[highway~\"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road)(_link)?$\"];out tags geom;";
     url="https://overpass-api.de/api/interpreter?data="+Uri.encode(query);break;
    default:throw new IOException();
   }
  }
  HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
  c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(24000);
  c.setRequestProperty("User-Agent","HarmonyxDrive/0.3 (Android app.harmonyx.drive)");
  c.setRequestProperty("Accept-Language","de,ru;q=0.8");
  try(InputStream in=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
   byte[] block=new byte[16384];int n;
   while((n=in.read(block))!=-1){if(buf.size()+n>12000000)throw new IOException();buf.write(block,0,n);}
   return buf.toByteArray();
  }finally{c.disconnect();}
 }
 private void permission(){
  if(checkSelfPermission(FINE)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{android.Manifest.permission.ACCESS_COARSE_LOCATION,FINE},10);
  else if(!gps.isProviderEnabled("gps"))startActivity(new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS));
  else listen();
 }
 public void onRequestPermissionsResult(int code,String[] p,int[] r){super.onRequestPermissionsResult(code,p,r);listen();}
 private void listen(){
  if(!visible||!ready)return;
  if(checkSelfPermission(FINE)!=PackageManager.PERMISSION_GRANTED){js("gpsStatus('Нажми ◎ для доступа к точному GPS')");return;}
  if(!gps.isProviderEnabled("gps")){js("gpsStatus('GPS выключен · нажми ◎')");return;}
  gps.removeUpdates(this);
  gps.requestLocationUpdates("gps",1000,0,this);
  js("gpsStatus('Поиск спутников…')");
 }
 protected void onResume(){super.onResume();visible=true;listen();}
 protected void onPause(){if(isInPictureInPictureMode()){super.onPause();return;}visible=false;if(speech!=null)speech.stop();gps.removeUpdates(this);js("gpsStatus('GPS на паузе')");super.onPause();}
 protected void onDestroy(){ready=false;if(speech!=null)speech.shutdown();web.destroy();super.onDestroy();}
 public void onLocationChanged(Location l){
  if(SystemClock.elapsedRealtimeNanos()-l.getElapsedRealtimeNanos()>5000000000L)return;
  double speed=l.hasSpeed()&&(!l.hasSpeedAccuracy()||l.getSpeedAccuracyMetersPerSecond()<3)?l.getSpeed()*3.6:-1;
  js("fix("+l.getLatitude()+","+l.getLongitude()+","+speed+","+(l.hasAccuracy()?l.getAccuracy():999)+","+(l.hasBearing()?l.getBearing():-1)+")");
 }
 public void onProviderDisabled(String p){js("gpsStatus('GPS выключен · нажми ◎')");}
 public void onProviderEnabled(String p){listen();}
 public void onStatusChanged(String p,int s,Bundle b){}
}
