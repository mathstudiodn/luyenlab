// Dates use Vietnam civil time (UTC+7), including on devices abroad.
function tmathOccasion(now){
  const local=new Date(now.getTime()+7*3600000);
  const day=local.toISOString().slice(5,10);
  const fixed={'12-24':'christmas','12-25':'christmas','01-01':'newYear','03-14':'pi',
    '04-30':'unity','05-01':'labor','11-20':'teachers','11-24':'culture'};
  if(fixed[day])return fixed[day];
  // Vietnamese lunar new year, not the UTC+8 Chinese calendar.
  const tet={2024:'02-10',2025:'01-29',2026:'02-17',2027:'02-06',2028:'01-26',
    2029:'02-13',2030:'02-02',2031:'01-23',2032:'02-11',2033:'01-31',2034:'02-19',
    2035:'02-08',2036:'01-28',2037:'02-15',2038:'02-04',2039:'01-24',2040:'02-12'};
  const year=local.getUTCFullYear();
  if(tet[year]){
    const elapsed=local.getTime()-Date.parse(year+'-'+tet[year]+'T00:00:00Z');
    if(elapsed>=0&&elapsed<3*86400000)return 'tet';
  }
  return '';
}

function tmathMark(key){
  const rays=(n,shape)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+360*i/n+' 32 32)">'+shape+'</g>').join('');
  const star='<path fill="#ffdc55" d="M32 4l7 19h21L43 36l6 21-17-13-17 13 6-21L4 23h21z"/>';
  const marks={
    christmas:['Giáng sinh','#164c53','<circle cx="10" cy="42" r="3"/><circle cx="51" cy="32" r="2"/><path fill="#e33543" d="M10 19Q35-17 57 17L42 12v7Z"/><rect x="8" y="15" width="39" height="7" rx="3"/><circle cx="56" cy="17" r="5"/>'],
    newYear:['Chúc mừng năm mới','#36267c','<g transform="translate(32 -4) scale(.55)" stroke="#ffe07a" stroke-width="5">'+rays(10,'<path d="M32 5v15"/>')+'</g><path fill="#61e1ed" d="M9 32l3 7 6 2-6 2-3 7-2-7-6-2 6-2Z"/>'],
    tet:['Chúc mừng năm mới âm lịch','#b41d31','<g transform="translate(34 32) scale(.48)" fill="#ffd249">'+rays(5,'<ellipse cx="32" cy="18" rx="11" ry="16"/>')+'<circle cx="32" cy="32" r="7" fill="#e77a15"/></g><path stroke="#ffd249" stroke-width="3" d="M10 0v24m-5-6h10"/>'],
    pi:['Ngày Pi','#194797','<path stroke="#6cf1ed" fill="none" stroke-width="5" d="M36 39q1-5 6-5h19m-16 0-4 21m13-21q-6 26 6 18"/>'],
    unity:['Ngày Thống nhất đất nước','#cb2032','<g transform="translate(33 31) scale(.5)">'+star+'</g>'],
    labor:['Ngày Quốc tế Lao động','#185784','<g transform="translate(31 30) scale(.5)" fill="#ffbd50">'+rays(8,'<rect x="26" y="1" width="12" height="15"/>')+'<circle cx="32" cy="32" r="23"/><circle cx="32" cy="32" r="11" fill="#185784"/></g>'],
    teachers:['Ngày Nhà giáo Việt Nam','#116659','<path fill="#ffde82" d="M9 42q13-2 22 5v12q-9-7-22-5zm46 0q-13-2-22 5v12q9-7 22-5z"/><path stroke="#ffc163" stroke-width="5" d="M56 11L44 35"/>'],
    culture:['Ngày Văn hóa Việt Nam','#80401f','<g fill="#ffd37e">'+rays(16,'<path d="M28 10l4-9 4 9Z"/>')+'<circle cx="32" cy="32" r="21" fill="none" stroke="#ffd37e" stroke-width="2"/></g>']
  };
  const [title,color,art]=marks[key];
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="white"><rect width="64" height="64" rx="15" fill="'+color+'"/><path d="M16 18h32v8H36v21h-8V26H16Z"/>'+art+'</svg>';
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
        logo.alt=mark.title;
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
