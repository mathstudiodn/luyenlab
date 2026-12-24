// Vietnamese civil dates, generated offline with @nghiavuive/lunar_date_vi 2.0.1.
// MMDD for Tết and Giỗ Tổ (regular lunar months).
const tmathLunarDates=[
  '02100418', // 2024
  '01290407', // 2025
  '02170426', // 2026
  '02060416', // 2027
  '01260404', // 2028
  '02130423', // 2029
  '02020412', // 2030
  '01230401', // 2031
  '02110419', // 2032
  '01310409', // 2033
  '02190428', // 2034
  '02080417', // 2035
  '01280406', // 2036
  '02150424', // 2037
  '02040413', // 2038
  '01240403', // 2039
  '02120420', // 2040
  '02010410', // 2041
  '01220429', // 2042
  '02100419', // 2043
  '01300407', // 2044
  '02170426', // 2045
  '02060415', // 2046
  '01260404', // 2047
  '02140422', // 2048
  '02020411', // 2049
  '01230401', // 2050
  '02110420', // 2051
  '02010409', // 2052
  '02180428', // 2053
  '02080417', // 2054
  '01280406', // 2055
  '02150424', // 2056
  '02040413', // 2057
  '01240402', // 2058
  '02120421', // 2059
  '02020410', // 2060
  '01210331', // 2061
  '02090419', // 2062
  '01290408', // 2063
  '02170426', // 2064
  '02050415', // 2065
  '01260404', // 2066
  '02140423', // 2067
  '02030411', // 2068
  '01230401', // 2069
  '02110420', // 2070
  '01310409', // 2071
  '02190427', // 2072
  '02070416', // 2073
  '01270405', // 2074
  '02150424', // 2075
  '02050413', // 2076
  '01240402', // 2077
  '02120421', // 2078
  '02020411', // 2079
  '01220330', // 2080
  '02090418', // 2081
  '01290407', // 2082
  '02170426', // 2083
  '02060414', // 2084
  '01260403', // 2085
  '02140422', // 2086
  '02030412', // 2087
  '01240401', // 2088
  '02100420', // 2089
  '01300409', // 2090
  '02180428', // 2091
  '02070416', // 2092
  '01270405', // 2093
  '02150424', // 2094
  '02050413', // 2095
  '01250402', // 2096
  '02120421', // 2097
  '02010411', // 2098
  '01210429', // 2099
  '02090418', // 2100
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
  women:['Ngày Phụ nữ Việt Nam','1020'],
  halloween:['Halloween','1031'],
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
    if(day===dates.slice(4))return 'kings';
    const tet=Date.UTC(year,Number(dates.slice(0,2))-1,Number(dates.slice(2,4)));
    const elapsed=local.getTime()-tet;
    if(elapsed>=-86400000&&elapsed<3*86400000)return 'tet';
  }
  return Object.keys(tmathHolidays).find(key=>tmathHolidays[key].includes(day))||'';
}

function tmathMark(key){
  return {title:tmathHolidays[key][0],src:'/season/'+key+'.webp'};
}
if(typeof document!=='undefined'){
  const logo=document.querySelector('header .brand img');
  if(logo){
    const original=logo.src;
    logo.addEventListener("error",()=>{
      if(logo.src===original)return;
      logo.closest(".brand").classList.remove("seasonal");
      logo.alt=logo.title="";
      logo.src=original;
    });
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
