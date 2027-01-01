using System;
using System.Windows.Forms;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Collections.Generic;
using System.Runtime.InteropServices;
class Drive: Form {
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 bool choosing=true,talk=false,shorter=false;
 Button near,voice,mic,fast,shortBtn,start,back;
 Button[] maps=new Button[3];
 void RefreshPage(){
  foreach(var b in buttons)b.Visible=!choosing&&!picking;
  foreach(var b in new[]{near,voice,mic})b.Visible=!picking;
  fast.Visible=shortBtn.Visible=start.Visible=choosing&&!picking;
  back.Visible=!choosing&&!picking;
  fast.BackColor=shorter?Color.White:C("08765c");fast.ForeColor=shorter?C("14383a"):Color.White;
  shortBtn.BackColor=!shorter?Color.White:C("08765c");shortBtn.ForeColor=!shorter?C("14383a"):Color.White;
  voice.Text=talk?"Голос вкл.":"Голос выкл.";voice.BackColor=talk?C("08765c"):Color.White;voice.ForeColor=talk?Color.White:C("14383a");
  Invalidate();
 }
 bool night;
 Label detail;
 Label Lbl(string txt,int y,int h,int size,string c){
  var l=new Label{Bounds=new Rectangle(474,y,340,h),Text=txt,Font=F(size),BackColor=Color.White,ForeColor=C(c),TextAlign=ContentAlignment.MiddleLeft};Controls.Add(l);return l;
 }
 void Side(){
  Lbl("Меню поездки",15,44,24,"123539");
  Lbl("БЕРЛИН    /    ПРИМЕР    /    0.3",57,27,13,"08765c");
  var names=new[]{"Маршрут и остановки","Дом, работа и парковка","Топливо и стоимость","Погода по пути","События на автобанах","История и пробег","Помощник Harmonyx","Офлайн-карты","Ночная тема","HUD и мини-окно"};
  var hints=new[]{
   "До пяти остановок. Можно избегать паромов, платных дорог и автобанов. Автоперерасчёт включён.",
   "Дом  ·  Берлин, Митте\nРабота  ·  Шарлоттенбург\nПарковка  ·  сохранить точку GPS",
   "7 л/100 км   ·   1,75 €/л\nБыстрый  ·  0,64 л   /   1,13 €\nКороткий  ·  0,53 л   /   0,92 €",
   "Старт  +12 °C  ·  Небольшой дождь\nВ пути  +13 °C  ·  Облачно\nФиниш  +14 °C  ·  Облачно",
   "Пример оповещения\nРемонт на A100 через 1,4 км.\nПроверь направление по знакам.",
   "Пример за неделю\n5 поездок   ·   127 км\nВремя в пути   ·   3 ч 15 мин",
   "Пример команды\n«Где поесть через 30 минут?»\nВ Android можно выбрать Claude или DeepSeek.",
   "Выбери регион Германии или Европы. В Android можно открыть .map и линию последней поездки без сети.",
   "Нажми ещё раз для смены темы карты. В Android есть автоматический режим и напоминания об отдыхе.",
   "В Android есть зеркальное отображение скорости и плавающее окно. Сначала проверь их на стоянке."
  };
  Button[] items=new Button[names.Length];
  detail=Lbl(hints[2],579,119,15,"153739");detail.BackColor=C("e5f4ed");detail.Padding=new Padding(14,3,14,3);
  for(int n=0;n<names.Length;n++){
   int j=n;
   var b=Btn("    "+names[n],474,98+47*n,340,41,delegate{
    foreach(var k in items){k.BackColor=C("f2f6f5");k.ForeColor=C("183d40");}
    items[j].BackColor=C("08765c");items[j].ForeColor=Color.White;detail.Text=hints[j];
    if(j==8){night=!night;Invalidate();}
   });
   b.TextAlign=ContentAlignment.MiddleLeft;b.UseCompatibleTextRendering=true;items[n]=b;
  }
  items[2].PerformClick();
  for(int k=0;k<items.Length;k++)if(k!=2){items[k].BackColor=C("f2f6f5");items[k].ForeColor=C("183d40");}
  Lbl("Демонстрация без GPS и сетевых запросов",700,23,12,"56746d");
 }
 void Places(){
  var f=new Form{Text="Рядом · Демо",ClientSize=new Size(390,480),StartPosition=FormStartPosition.CenterParent,BackColor=Color.White};
  var places=new ListBox{Dock=DockStyle.Fill,Font=F(17),BorderStyle=BorderStyle.None};
  places.Items.AddRange("АЗС|Зарядки|Парковки|Бесплатные парковки|Зоны отдыха|Туалеты|Питьевая вода|Кафе и рестораны|Магазины|Отели и кемпинги|Аптеки|Больницы и клиники|Полиция|Банкоматы и банки|Автосервис и шиномонтаж|Автомойки|Вокзалы и аэропорты|Достопримечательности".Split('|'));
  f.Controls.Add(places);f.ShowDialog(this);f.Dispose();
 }
 int mode=0; bool picking=false;
 CheckedListBox list=new CheckedListBox();
 Button[] buttons=new Button[3];
 Button countries,done;
 static Color C(string s){return ColorTranslator.FromHtml("#"+s);}
 static SolidBrush B(string s){return new SolidBrush(C(s));}
 static Font F(float size){return new Font("Segoe UI",size,FontStyle.Bold,GraphicsUnit.Pixel);}
 void T(Graphics g,string s,float x,float y,float size,string c){
  using(var f=F(size))using(var b=B(c))using(var fmt=new StringFormat()){
   fmt.Alignment=StringAlignment.Center;fmt.LineAlignment=StringAlignment.Center;g.DrawString(s,f,b,x,y,fmt);
  }
 }
 Button Btn(string title,int x,int y,int w,int h,EventHandler fn){
  var b=new Button{Text=title,Bounds=new Rectangle(x,y,w,h),FlatStyle=FlatStyle.Flat,BackColor=C("08765c"),ForeColor=Color.White,Font=F(15),Cursor=Cursors.Hand};
  b.UseCompatibleTextRendering=true;b.FlatAppearance.BorderSize=0;b.Click+=fn;Controls.Add(b);return b;
 }
 Drive(){
  Text="Harmonyx Drive 0.3   ·   Прототип";DoubleBuffered=true;StartPosition=FormStartPosition.CenterScreen;
  FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;AutoScaleMode=AutoScaleMode.None;
  ClientSize=new Size(840,732);BackColor=C("e8efee");
  using(var bm=new Bitmap(40,40)){using(var g=Graphics.FromImage(bm)){g.Clear(C("08765c"));g.FillPolygon(Brushes.White,new Point[]{new Point(20,4),new Point(34,34),new Point(20,27),new Point(6,34)});}Icon=Icon.FromHandle(bm.GetHicon());}
  countries=Btn("DE  +",335,13,98,42,delegate{Picker(true);});
  list.SetBounds(18,90,412,542);list.CheckOnClick=true;list.Font=F(19);list.BorderStyle=BorderStyle.None;
  list.Items.AddRange("Австрия|Бельгия|Болгария|Венгрия|Греция|Дания|Ирландия|Испания|Италия|Кипр|Латвия|Литва|Люксембург|Мальта|Нидерланды|Норвегия|Польша|Португалия|Румыния|Словакия|Словения|Финляндия|Франция|Хорватия|Чехия|Швейцария|Швеция|Эстония".Split('|'));
  Controls.Add(list);done=Btn("Готово",18,652,412,56,delegate{Picker(false);});
  for(int i=0;i<3;i++){int j=i;buttons[i]=Btn(new[]{"46 км/ч","58 км/ч","Нет лимита"}[i],12+143*i,661,137,53,delegate{mode=j;UpdateMode();});}
  near=Btn("Рядом",13,78,100,42,delegate{Places();});
  voice=Btn("",121,78,134,42,delegate{talk=!talk;RefreshPage();});
  mic=Btn("Микрофон",263,78,172,42,delegate{MessageBox.Show(this,"Пример команды: «Из Берлина в Гамбург».\nГолосовой ввод работает в Android-версии.","Демо голосового ввода");});
  fast=Btn("Самый быстрый     18 мин   /   9,2 км",14,514,420,46,delegate{shorter=false;RefreshPage();});
  shortBtn=Btn("Самый короткий     22 мин   /   7,5 км",14,568,420,46,delegate{shorter=true;RefreshPage();});
  start=Btn("Начать поездку",14,647,420,60,delegate{choosing=false;RefreshPage();});
  start.BackColor=C("0d282c");
  back=Btn("Маршруты",296,434,138,39,delegate{choosing=true;RefreshPage();});
  Side();Picker(false);UpdateMode();
 }
 void Picker(bool on){picking=on;list.Visible=done.Visible=on;countries.Visible=!on;countries.Text="DE  +"+(list.CheckedItems.Count==0?"":list.CheckedItems.Count.ToString());RefreshPage();}
 void UpdateMode(){for(int i=0;i<3;i++){buttons[i].BackColor=i==mode?C("08765c"):Color.White;buttons[i].ForeColor=i==mode?Color.White:C("14383a");}Invalidate();}
 protected override void OnPaint(PaintEventArgs e){
  Graphics g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
  g.Clear(C("e8efee"));g.FillRectangle(Brushes.White,448,0,392,732);
  if(picking){T(g,"Страны поиска",224,30,22,"14383a");T(g,"Германия включена всегда",224,63,15,"08765c");return;}
  g.FillRectangle(Brushes.White,0,0,448,68);
  T(g,"Harmonyx Drive",120,33,23,"14383a");T(g,"ДЕМО",270,33,13,"08765c");
  var state=g.Save();g.SetClip(new Rectangle(0,68,448,416));g.FillRectangle(Brushes.WhiteSmoke,0,68,448,416);
  g.TranslateTransform(225,290);g.RotateTransform(-16);
  using(var block=B("e4e3dc"))using(var house=B("d7d7d0"))
  for(int i=-4;i<4;i++)for(int j=-5;j<5;j++){
   int x=i*122+6,y=j*82+6;g.FillRectangle(block,x,y,110,70);g.FillRectangle(house,x+9,y+8,90,18);g.FillRectangle(house,x+9,y+33,34,29);g.FillRectangle(house,x+56,y+33,43,29);
  }
  using(var park=B("b9dfc2"))g.FillRectangle(park,-238,-76,110,152);
  using(var river=new Pen(C("92d6ef"),39))g.DrawBezier(river,-350,55,-90,250,65,-30,350,112);
  using(var road=new Pen(Color.White,28)){g.DrawLine(road,0,-300,0,300);g.DrawLine(road,-300,0,300,0);}
  using(var p=new Pen(C("ffdf91"),19))g.DrawLine(p,0,-300,0,300);
  if(choosing||shorter)using(var alt=new Pen(C(shorter?"08765c":"85959c"),8)){alt.LineJoin=LineJoin.Round;g.DrawLines(alt,new Point[]{new Point(0,105),new Point(0,82),new Point(122,82),new Point(122,-250)});}
  if(choosing||!shorter)using(var route=new Pen(C(shorter?"85959c":"1677ea"),10)){route.LineJoin=LineJoin.Round;g.DrawLines(route,new Point[]{new Point(0,105),new Point(0,0),new Point(122,0),new Point(122,-250)});}
  T(g,"Unter den Linden",94,26,13,"455f65");T(g,"Парк",-178,-23,14,"407751");
  using(var blue=B("1677ea")){g.FillEllipse(Brushes.White,-21,84,42,42);g.FillEllipse(blue,-17,88,34,34);}
  g.FillPolygon(Brushes.White,new Point[]{new Point(0,93),new Point(-9,113),new Point(0,109),new Point(9,113)});g.Restore(state);
  if(night)using(var dim=new SolidBrush(Color.FromArgb(110,4,34,48)))g.FillRectangle(dim,0,215,448,269);
  if(choosing){
   using(var d=B("0d282c"))g.FillRectangle(d,12,135,424,75);
   T(g,"Берлин   ·   Вокзал   →   Александерплац",224,160,17,"ffffff");
   T(g,"Демо   ·   +12 °C   ·   небольшой дождь",224,188,14,"b5e5da");
   T(g,"Выбери маршрут",224,492,17,"14383a");return;
  }
  using(var dark=B("0d282c")){g.FillRectangle(dark,12,134,424,79);g.FillRectangle(dark,0,484,448,162);}
  T(g,"Через 350 м направо   ↱",224,159,22,"ffffff");T(g,"Unter den Linden   ·   3,2 км   ·   8 мин",224,191,15,"a2f1d5");
  using(var a=B("0d282c"))g.FillRectangle(a,168,218,112,38);
  T(g,"↑   ↑",198,235,21,"acb9b8");T(g,"↱",253,235,24,"76ffcf");
  T(g,talk?"Берлин   ·   Демонстрация голосового режима":"Берлин   ·   Условная карта   ·   Без звука",224,501,13,"b5e5da");
  if(mode==1)using(var red=B("ad2028"))g.FillRectangle(red,0,519,448,127);
  T(g,"СКОРОСТЬ",68,541,12,"c5e1df");T(g,mode==1?"58":"46",68,581,51,"ffffff");T(g,"км/ч",68,621,13,"c5e1df");
  T(g,new[]{"Лимит по карте","Выше на 8 км/ч","Нет данных"}[mode],222,570,18,"ffffff");T(g,"Friedrichstraße",222,598,14,"c5e1df");
  T(g,"ЛИМИТ OSM",378,541,12,"c5e1df");g.FillEllipse(Brushes.White,340,555,76,76);using(var p=new Pen(C("ef4244"),7))g.DrawEllipse(p,340,555,76,76);T(g,mode==2?"—":"50",378,592,33,"122324");
 }
 [STAThread]static void Main(){SetProcessDPIAware();Application.EnableVisualStyles();var window=new Drive();
 if(Environment.GetCommandLineArgs().Length==2){
  window.Show();window.Update();
  if(Environment.GetCommandLineArgs()[1]=="--trip"){window.choosing=false;window.mode=1;window.RefreshPage();window.UpdateMode();window.Update();}
  using(var bmp=new Bitmap(window.Width,window.Height)){
   window.DrawToBitmap(bmp,new Rectangle(Point.Empty,window.Size));bmp.Save(window.choosing?"Drive03.png":"Driving03.png",System.Drawing.Imaging.ImageFormat.Png);
  }
  window.Dispose();return;
 }
 Application.Run(window);}
}

