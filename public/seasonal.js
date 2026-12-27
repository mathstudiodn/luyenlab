// Vietnamese civil dates, generated offline with @nghiavuive/lunar_date_vi 2.0.1.
// MMDD for Tết, Giỗ Tổ and Trung thu (regular lunar months).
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
const tmathHolidays={
  newYear:['Tết Dương lịch','0101'],
  tet:['Tết Nguyên đán'],
  valentine:['Valentine','0214'],
  iwd:['Ngày Quốc tế Phụ nữ','0308'],
  pi:['Ngày số Pi','0314'],
  kings:['Giỗ Tổ Hùng Vương'],
  birthday:['Chúc mừng sinh nhật','0409','0410'],
  unity:['Ngày Thống nhất','0430'],
  labor:['Ngày Quốc tế Lao động','0501'],
  tribute:['Ngày Tổ quốc Tri ân','0727'],
  national:['Quốc khánh Việt Nam','0902'],
  moon:['Tết Trung thu'],
  women:['Ngày Phụ nữ Việt Nam','1020'],
  halloween:['Halloween','1031'],
  men:['Ngày Quốc tế Nam giới','1119'],
  teachers:['Ngày Nhà giáo Việt Nam','1120'],
  culture:['Ngày Văn hóa Việt Nam','1124'],
  christmas:['Giáng sinh','1224','1225']
};

function tmathOccasion(now){
  const local=new Date(now.getTime()+7*3600000);
  const day=local.toISOString().slice(5,10).replace('-','');
  const year=local.getUTCFullYear(),dates=tmathLunarDates[year-2024];
  // Lunar celebrations take precedence. The eve is always one day before Tết.
  if(dates){
    if(day===dates.slice(4,8))return 'kings';
    if(day===dates.slice(8))return 'moon';
    const tet=Date.UTC(year,Number(dates.slice(0,2))-1,Number(dates.slice(2,4)));
    const elapsed=local.getTime()-tet;
    if(elapsed>=-86400000&&elapsed<3*86400000)return 'tet';
  }
  return Object.keys(tmathHolidays).find(key=>tmathHolidays[key].includes(day))||'';
}

function tmathMark(key){
  return {title:tmathHolidays[key][0],src:'/season/'+key+'.webp'};
}
function paintSeason(key){
  const logo=document.querySelector('header .brand img');
  if(!logo)return;
  const brand=logo.closest('.brand');
  if(!brand)return;
  brand.classList.toggle('seasonal',Boolean(key));
  brand.title=key?tmathHolidays[key][0]:'';
  const hero=document.querySelector('.hero.study');
  if(!hero)return;
  const current=hero.querySelector('.season-banner');
  if(current?.dataset.season===key)return;
  current?.remove();
  if(!key)return;
  const mark=tmathMark(key),banner=document.createElement('img');
  banner.className='season-banner';
  banner.dataset.season=key;
  banner.alt=mark.title;
  banner.onerror=()=>banner.remove();
  banner.src=mark.src;
  hero.append(banner);
}
if(typeof document!=='undefined'){
  let seasonTimer;
  function refreshSeason(){
    const now=new Date();
    paintSeason(tmathOccasion(now));
    clearTimeout(seasonTimer);
    seasonTimer=setTimeout(refreshSeason,86400000-(now.getTime()+7*3600000)%86400000);
  }
  refreshSeason();
  window.addEventListener('pageshow',refreshSeason);
  document.addEventListener('visibilitychange',refreshSeason);
}
