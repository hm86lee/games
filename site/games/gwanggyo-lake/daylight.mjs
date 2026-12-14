// Fixed UTC+9, independent of browser locale and daylight-saving settings.
const periods=[
  {hour:0,name:'새벽',horizon:0xf6afc3,sky:0x7972b4,top:0x303469,light:0xffc7dc,power:1.22,stars:.47,alt:.056},
  {hour:5,name:'아침',horizon:0xffdfaa,sky:0x88cde9,top:0x4e85c6,light:0xffdeb5,power:2.04,stars:0,alt:.18},
  {hour:10,name:'낮',horizon:0xd6f3fa,sky:0x60baf3,top:0x2467bb,light:0xfffaf2,power:2.25,stars:0,alt:.62},
  {hour:17,name:'저녁',horizon:0xffc48f,sky:0xfe8785,top:0x49448e,light:0xffd0a0,power:2.02,stars:.08,alt:.111},
  {hour:20,name:'밤',horizon:0x726c9f,sky:0x233566,top:0x090f30,light:0xb9d4ff,power:1.06,stars:1,alt:.204}
];
export function daylight(ms){
  const kst=new Date(ms+9*3600000).getUTCHours();
  return periods.findLast(period=>period.hour<=kst);
}
