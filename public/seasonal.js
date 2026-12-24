// Vietnamese civil dates, generated offline with @nghiavuive/lunar_date_vi 2.0.1.
// Three MMDD pairs per year: 1/1, 10/3 and 15/8 (non-intercalary lunar months).
const tmathLunarDates=[
  '021004180917', // 2024
  '012904071006', // 2025
  '021704260925', // 2026
  '020604160915', // 2027
  '012604041003', // 2028
  '021304230922', // 2029
  '020204120912', // 2030
  '012304011001', // 2031
  '021104190919', // 2032
  '013104090908', // 2033
  '021904280926', // 2034
  '020804170916', // 2035
  '012804061004', // 2036
  '021504240924', // 2037
  '020404130913', // 2038
  '012404031002', // 2039
  '021204200920', // 2040
  '020104100909', // 2041
  '012204290928', // 2042
  '021004190917', // 2043
  '013004071005', // 2044
  '021704260925', // 2045
  '020604150915', // 2046
  '012604041004', // 2047
  '021404220922', // 2048
  '020204110911', // 2049
  '012304010930', // 2050
  '021104200919', // 2051
  '020104090907', // 2052
  '021804280926', // 2053
  '020804170916', // 2054
  '012804061005', // 2055
  '021504240924', // 2056
  '020404130913', // 2057
  '012404021002', // 2058
  '021204210921', // 2059
  '020204100909', // 2060
  '012103310928', // 2061
  '020904190917', // 2062
  '012904081006', // 2063
  '021704260925', // 2064
  '020504150914', // 2065
  '012604041003', // 2066
  '021404230923', // 2067
  '020304110911', // 2068
  '012304010929', // 2069
  '021104200919', // 2070
  '013104090908', // 2071
  '021904270926', // 2072
  '020704160916', // 2073
  '012704051005', // 2074
  '021504240924', // 2075
  '020504130912', // 2076
  '012404021001', // 2077
  '021204210920', // 2078
  '020204110910', // 2079
  '012203300927', // 2080
  '020904180917', // 2081
  '012904071006', // 2082
  '021704260926', // 2083
  '020604140914', // 2084
  '012604031003', // 2085
  '021404220922', // 2086
  '020304120911', // 2087
  '012404010929', // 2088
  '021004200918', // 2089
  '013004090908', // 2090
  '021804280927', // 2091
  '020704160916', // 2092
  '012704051005', // 2093
  '021504240924', // 2094
  '020504130913', // 2095
  '012504020930', // 2096
  '021204210920', // 2097
  '020104110909', // 2098
  '012104290928', // 2099
  '020904180918', // 2100
];
function tmathOccasion(now){
  const local=new Date(now.getTime()+7*3600000);
  const day=local.toISOString().slice(5,10).replace('-','');
  const fixed={'1224':'christmas','1225':'christmas','0101':'newYear','0308':'iwd','0314':'pi',
    '0430':'unity','0501':'labor','0902':'national','0905':'school','1020':'women',
    '1120':'teachers','1124':'culture'};
  if(fixed[day])return fixed[day];
  const dates=tmathLunarDates[local.getUTCFullYear()-2024];
  if(!dates)return '';
  if(day===dates.slice(4,8))return 'kings';
  if(day===dates.slice(8))return 'moon';
  const elapsed=local-Date.UTC(local.getUTCFullYear(),Number(dates.slice(0,2))-1,Number(dates.slice(2,4)));
  return elapsed>=0&&elapsed<3*86400000?'tet':'';
}

function tmathMark(key){
  const gold='#e7b353',red='#c71927',blue='#143963',green='#08553d',navy='#111c3c';
  const at=(x,y,s,art,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">${art}</g>`;
  const radial=(n,art)=>Array.from({length:n},(_,i)=>at(0,0,1,art,360*i/n)).join('');
  const path=(d,fill)=>`<path d="${d}" fill="${fill}"/>`;
  const line=(d,color=gold,w=2)=>`<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none"/>`;
  const dot=(r,c)=>`<circle r="${r}" fill="${c}"/>`;
  const star=path('M0-15L4-5H16L6 2 10 14 0 7-10 14-6 2-16-5H-4Z','#ffda49');
  const flower=c=>radial(5,at(0,-6,1,dot(5,c)))+dot(3,'#f79530');
  const blossom=flower('#fb8796'),mai=flower('#ffda58');
  const branch=line('M0 18Q19 4 56 0M26 6l6-10','#75462d',3)+at(14,10,.9,mai)+at(32,-2,.6,mai)+at(50,1,.6,blossom);
  const burst=radial(14,line('M0-5V-17M3-12L5-24',gold,1.4));
  const drum=line('M-29 0a29 29 0 1 0 58 0a29 29 0 1 0-58 0M-20 0a20 20 0 1 0 40 0a20 20 0 1 0-40 0')+radial(20,path('M-3-22L0-28 3-22Z',gold));
  const ribbon=path('M61 69C100 59 92 89 144 71Q174 60 222 74L211 80 221 88C174 73 159 87 127 89S87 74 61 82Z','url(#silk)');
  const flag=line('M-11-9L-11 16','#81532d')+path('M-10-10Q-4-6 12-10V6Q-1 10-10 6Z',red)+at(1,-1,.42,star);
  const flags=at(117,17,1,flag,-18)+at(197,17,1,flag,17);
  const book=path('M-35-6Q-14-10 0-2Q16-10 35-6V7Q16 3 0 10Q-16 3-35 7Z','#fbe8bb')+line('M-32-2Q-17-5-4 1M4 1Q17-5 32-2M-32 2Q-17-1-4 5M4 5Q17-1 32 2M-35 8Q-18 5 0 11Q18 5 35 8M0 10V0','#87532d',2);
  const gear=radial(10,path('M-3-17H3V-10H-3Z',gold))+dot(13,gold)+dot(7,'#fff');
  const hat=path('M-25 6L0-13 25 6Q0 11-25 6','#f5ce86')+line('M-25 6L0-13 25 6Q0 11-25 6M-9 7L0-13 9 7','#965425',1.5);
  const lotus=path('M-18-6Q-6-7 0 4Q5-7 18-6Q12 9 0 8Q-13 9-18-6','#e76483')+path('M0-16Q14 0 0 8Q-14 0 0-16','#ffa6b5');
  const pen=path('M-3-20H3V11L0 20-3 11Z','#f4b940')+path('M-3 11H3L0 20Z',navy);
  const marks={
    christmas:['Giáng sinh',green,green,path('M9 47Q6-4 45 5L71 25Q30 16 9 47',red)+line('M23 32Q42 18 69 25','#d2e6f4',11)+line('M23 30Q42 16 69 23','white',7)+at(9,46,1,dot(7,'#daeefa'))+line('M101 36Q110 29 124 34L137 31 149 35M186 66l3 9 4-9','#c5eafa',5)+at(192,24,.76,blossom)+path('M189 22l-18-11 5 14 13 1M197 24l14-12-3 12-11 4',green)],
    newYear:['Chúc mừng năm mới',navy,navy,at(68,30,.65,burst)+at(25,65,.6,burst)+at(111,20,.62,burst)+at(201,19,.84,burst)+at(153,79,.52,burst)+at(190,75,.35,star)+at(148,16,.36,star)],
    tet:['Tết Nguyên đán',red,navy,at(12,20,.78,branch)+at(78,16,1.18,branch,-8)+at(214,31,1,blossom)+at(197,18,.72,blossom)+at(107,75,.96,branch,9)+at(63,65,1,path('M-10-12H10V14H-10Z','#ec4826')+line('M-10-12L0-3 10-12')+dot(4,gold),13)],
    kings:['Giỗ Tổ Hùng Vương','#ac4321',navy,at(47,51,1,drum)+flags+line('M106 77q13-9 25 0t25 0t25 0t27 0M119 83q13-8 25 0t25 0t25 0',gold,3),at(158,50,1.35,drum)],
    pi:['Ngày Pi',blue,blue,line('M52 55H78M60 55L55 73M72 55Q66 76 78 71','#c3dcff',4)+line('M118 10V30M109 23H144M120 12Q134 12 139 23','#40958e')+line('M172 29L182 6 189 29M182 6V2',blue,3)+line('M198 14L218 16 216 30ZM128 82L178 70 180 77 130 89Z',gold,3)+line('M95 58l-7 7m0-7 7 7',red)],
    unity:['Ngày Thống nhất đất nước',red,navy,ribbon+at(62,65,1,star)+line('M103 77Q124 86 152 77T208 76',gold,3)+at(119,21,.42,star)+path('M156 26l10-6Q157 13 159 6L175 16Q183 11 187 17L193 18 184 20Q179 28 169 24L154 30Z','#90bad2')],
    labor:['Ngày Quốc tế Lao động',blue,blue,at(64,66,.77,gear)+at(178,19,.75,gear)+at(139,78,.72,gear)+at(161,81,.44,gear),line('M97 22H219M97 75H219M107 13V83M209 13V83','#adcad9',1)],
    national:['Quốc khánh Việt Nam',red,navy,ribbon+at(62,65,1,star)+flags+at(181,78,.93,lotus)+at(157,22,.56,lotus)],
    teachers:['Ngày Nhà giáo Việt Nam',green,green,at(46,70,.85,book)+at(69,54,.94,pen,32)+at(156,24,1.38,book)+at(156,73,1.38,book)+at(196,77,1,flower('#ce3341'))],
    culture:['Ngày Văn hóa Việt Nam','#864216',navy,at(31,34,.78,hat,-20)+at(116,23,1,hat,-12)+at(198,21,.83,lotus)+at(114,79,.89,lotus)+at(175,76,.65,branch),'<g clip-path="url(#tile)">'+at(66,75,.92,drum)+'</g>'],
    school:['Ngày khai giảng',blue,blue,at(44,72,.87,book)+at(112,19,.6,star)+at(180,19,.87,pen,67)+at(156,75,1.4,book)],
    iwd:['Ngày Quốc tế Phụ nữ','#703695','#52216f',at(65,52,.88,blossom)+at(65,70,1.08,mai)+line('M103 79Q145 67 181 80T218 72','#75a881',3)+at(135,74,.7,blossom)+at(198,79,.82,flower('#b894ea'))+at(183,20,.84,blossom)+at(202,23,.53,mai)],
    women:['Ngày Phụ nữ Việt Nam','#912957',green,at(65,66,.93,blossom)+at(88,28,1,branch,-14)+at(187,78,1,lotus)+at(208,24,.7,blossom)],
    moon:['Tết Trung thu','#482571',navy,at(63,65,1,star)+at(180,17,.81,dot(16,'#ffdb77'))+at(118,78,.65,star)+line('M207 3V29M204 28v5m6-5v5',red,2)+at(207,19,1,dot(11,red)+line('M0-10V10M0-10Q-12 0 0 10M0-10Q12 0 0 10M-5-11H5M-5 11H5',gold,1.4))]
  };
  const [title,color,ink,front,back='']=marks[key];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 96">
    <defs><linearGradient id="light" x2="0" y2="1"><stop stop-color="white" stop-opacity=".13"/><stop offset=".5" stop-color="white" stop-opacity="0"/><stop offset="1" stop-opacity=".13"/></linearGradient><linearGradient id="silk"><stop stop-color="#99132a"/><stop offset=".5" stop-color="#f53723"/><stop offset="1" stop-color="#bc0921"/></linearGradient>
    <clipPath id="tile"><rect x="9" y="13" width="74" height="74" rx="16"/></clipPath></defs>
    <rect x="9" y="13" width="74" height="74" rx="16" fill="${color}"/>
    <rect x="9" y="13" width="74" height="74" rx="16" fill="url(#light)"/>
    <g opacity=".55">${back}</g>
    <path fill="white" d="M27 31H65V40H51V70H41V40H27Z"/>
    <text x="98" y="64" fill="${ink}" stroke="white" stroke-width="3" paint-order="stroke" font-family="Arial,sans-serif" font-weight="bold" font-size="39" textLength="118" lengthAdjust="spacingAndGlyphs">TMath</text>
    ${front}</svg>`;
  return {title,src:'data:image/svg+xml,'+encodeURIComponent(svg)};
}
if(typeof document!=='undefined'){
  const logo=document.querySelector('header .brand img');
  if(logo){
    const original=logo.src;
    let timer,previous='';
    function refresh(){
      const now=new Date(),key=tmathOccasion(now);
      if(previous!==key){
        const mark=key?tmathMark(key):{title:'',src:original};
        logo.src=mark.src;
        logo.closest(".brand").classList.toggle("seasonal",Boolean(key));
        logo.alt=key?"TMath · "+mark.title:"";
        logo.title=mark.title;
        previous=key;
      }
      clearTimeout(timer);
      timer=setTimeout(refresh,86400000-(now.getTime()+7*3600000)%86400000);
    }
    refresh();
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);
  }
}
