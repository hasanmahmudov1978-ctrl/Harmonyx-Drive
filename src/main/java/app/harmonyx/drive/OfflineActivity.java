package app.harmonyx.drive;
import android.app.*;
import android.content.*;
import android.location.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import org.mapsforge.map.android.graphics.AndroidGraphicFactory;
import org.mapsforge.map.android.view.MapView;
import org.mapsforge.map.android.util.AndroidUtil;
import org.mapsforge.map.reader.MapFile;
import org.mapsforge.map.rendertheme.internal.MapsforgeThemes;
import org.mapsforge.map.layer.overlay.*;
import org.mapsforge.core.model.LatLong;
import org.mapsforge.core.graphics.Paint;

public class OfflineActivity extends Activity implements LocationListener {
 MapView map; FixedPixelCircle position; LocationManager gps; TextView status; boolean follow;
 protected void onCreate(Bundle b){
  super.onCreate(b);
  AndroidGraphicFactory.createInstance(getApplication());
  gps=(LocationManager)getSystemService(LOCATION_SERVICE);
  try{
   String name=getIntent().getStringExtra("file");
   if(name==null||!name.matches("[a-zA-Z0-9_-]+[.]map"))throw new IOException();
   File f=new File(getFilesDir(),name);
   MapFile reader=new MapFile(f);
   map=new MapView(this);
   map.setClickable(true);map.setBuiltInZoomControls(true);
   map.setZoomLevelMin((byte)4);map.setZoomLevelMax((byte)19);
   map.setCenter(reader.boundingBox().getCenterPoint());map.setZoomLevel((byte)9);
   map.getLayerManager().getLayers().add(AndroidUtil.createTileRendererLayer(
     new org.mapsforge.map.layer.cache.InMemoryTileCache(48),map.getModel().mapViewPosition,reader,MapsforgeThemes.DEFAULT));
   Paint stroke=AndroidGraphicFactory.INSTANCE.createPaint();
   stroke.setColor(0xff176ce8);stroke.setStrokeWidth(8);stroke.setStyle(org.mapsforge.core.graphics.Style.STROKE);
   Polyline path=new Polyline(stroke,AndroidGraphicFactory.INSTANCE);
   File route=new File(getFilesDir(),"route.csv");
   if(route.exists())try(BufferedReader br=new BufferedReader(new FileReader(route))){
    String s;while((s=br.readLine())!=null){String[] a=s.split(",");path.addPoint(new LatLong(Double.parseDouble(a[0]),Double.parseDouble(a[1])));}
   }
   map.getLayerManager().getLayers().add(path);
   Paint dot=AndroidGraphicFactory.INSTANCE.createPaint();dot.setColor(0xff006857);
   position=new FixedPixelCircle(null,8,dot,null);
   map.getLayerManager().getLayers().add(position);
   LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
   status=new TextView(this);status.setPadding(18,16,18,16);status.setText("Офлайн · "+name+" · © OpenStreetMap · Mapsforge");
   layout.addView(status);layout.addView(map,new LinearLayout.LayoutParams(-1,0,1));
   Button loc=new Button(this);loc.setText("Следовать за GPS");loc.setOnClickListener(v->{follow=!follow;loc.setText(follow?"Свободная карта":"Следовать за GPS");});
   layout.addView(loc);setContentView(layout);
  }catch(Exception e){Toast.makeText(this,"Не удалось открыть карту Mapsforge",Toast.LENGTH_LONG).show();finish();}
 }
 protected void onResume(){super.onResume();if(map!=null&&checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==0&&gps.isProviderEnabled("gps"))gps.requestLocationUpdates("gps",1500,0,this);}
 protected void onPause(){gps.removeUpdates(this);super.onPause();}
 protected void onDestroy(){if(map!=null)map.destroyAll();super.onDestroy();}
 public void onLocationChanged(Location l){
  if(position==null)return;
  LatLong p=new LatLong(l.getLatitude(),l.getLongitude());position.setLatLong(p);position.requestRedraw();
  if(follow)map.setCenter(p);
  status.setText("Офлайн · "+(l.hasSpeed()?Math.round(l.getSpeed()*3.6)+" км/ч":"GPS")+" · © OpenStreetMap · Mapsforge");
 }
 public void onProviderDisabled(String p){if(position!=null)position.setLatLong(null);}
 public void onProviderEnabled(String p){}
 public void onStatusChanged(String p,int s,Bundle b){}
}
