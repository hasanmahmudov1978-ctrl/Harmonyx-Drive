package app.harmonyx.drive;
import android.content.Intent;
import android.net.Uri;
import androidx.car.app.*;
import androidx.car.app.model.*;
import androidx.car.app.validation.HostValidator;
import org.json.*;

public class CarService extends CarAppService {
 public HostValidator createHostValidator(){
  return new HostValidator.Builder(this).addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample).build();
 }
 public Session onCreateSession(){
  return new Session(){
   public Screen onCreateScreen(Intent intent){
    return new Screen(getCarContext()){
     public Template onGetTemplate(){
      ItemList.Builder list=new ItemList.Builder().setNoItemsMessage("Сохрани Дом, Работу или парковку на телефоне");
      try{
       JSONArray arr=new JSONArray(getSharedPreferences("auto",0).getString("places","[]"));
       for(int i=0;i<arr.length()&&i<5;i++){
        JSONObject place=arr.getJSONObject(i);
        double lat=place.getDouble("lat"),lon=place.getDouble("lon");
        String title=place.getString("name");
        Intent nav=new Intent(CarContext.ACTION_NAVIGATE,Uri.parse("geo:0,0?q="+lat+","+lon));
        list.addItem(new Row.Builder().setTitle(title).addText("Открыть в навигаторе")
         .setMetadata(new Metadata.Builder().setPlace(new Place.Builder(CarLocation.create(lat,lon)).build()).build())
         .setOnClickListener(()->getCarContext().startCarApp(nav)).build());
       }
      }catch(JSONException ignored){}
      return new ListTemplate.Builder().setTitle("Harmonyx Drive · Места").setHeaderAction(Action.APP_ICON).setSingleList(list.build()).build();
     }
    };
   }
  };
 }
}
