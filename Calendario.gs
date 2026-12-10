// Pegar en Apps Script vinculado a la hoja de torneos.
function prepararCalendario() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheets().find(s => s.getSheetId() === 0);
  if (!sheet) throw Error('No se encuentra la pestaña gid=0');
  PropertiesService.getScriptProperties().setProperties({SPREADSHEET_ID:ss.getId(), SHEET_ID:String(sheet.getSheetId())});
  leerTorneos_();
}
function leerTorneos_() {
  const p=PropertiesService.getScriptProperties();
  const sheet=SpreadsheetApp.openById(p.getProperty('SPREADSHEET_ID')).getSheets().find(s=>String(s.getSheetId())===p.getProperty('SHEET_ID'));
  const lock=LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const rows=sheet.getDataRange().getDisplayValues();
    const headers=rows[0].map(x=>x.trim().toLowerCase());
    for(const h of ['fecha','tienda','modalidad']) if(!headers.includes(h)) throw Error('Falta columna '+h);
    let idx=headers.indexOf('id');
    if(idx<0){idx=headers.length;sheet.getRange(1,idx+1).setValue('id');headers.push('id');}
    const seen=new Set(), out=[];
    for(let i=1;i<rows.length;i++){
      const r=Object.fromEntries(headers.map((h,j)=>[h,(rows[i][j]||'').trim()]));
      if(!r.fecha||!r.tienda||!r.modalidad) continue;
      if(!r.id||seen.has(r.id)){r.id=Utilities.getUuid();sheet.getRange(i+1,idx+1).setValue(r.id);}
      seen.add(r.id);out.push(r);
    }
    SpreadsheetApp.flush();return out;
  } finally {lock.releaseLock();}
}
function fecha_(s){
  let m=String(s||'').trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/), y,mo,d;
  if(m){[,y,mo,d]=m;}else{m=String(s||'').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);if(!m)throw Error('Fecha inválida: '+s);[,d,mo,y]=m;}
  const dt=new Date(Date.UTC(+y,+mo-1,+d));if(dt.getUTCFullYear()!==+y||dt.getUTCMonth()!==+mo-1||dt.getUTCDate()!==+d)throw Error('Fecha inválida: '+s);return dt;
}
function dia_(d){return Utilities.formatDate(d,'UTC','yyyyMMdd');}
function texto_(s){return String(s||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
function plegar_(s){let out='',n=0;for(const c of s){const b=Utilities.newBlob(c).getBytes().length;if(n+b>75){out+='\r\n ';n=1;}out+=c;n+=b;}return out;}
function generar_(rows,local){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sevilla VGC//Calendario//ES','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Sevilla VGC - '+(local?'Local':'Completo')];
 const stamp=Utilities.formatDate(new Date(),'UTC',"yyyyMMdd'T'HHmmss'Z'");
 for(const r of rows){
  if(local&&!['challenge','cup','especial'].includes(r.modalidad.toLowerCase()))continue;
  const start=fecha_(r.fecha),end=fecha_(r.fecha_fin||r.fecha);if(end<start)throw Error('fecha_fin anterior a fecha: '+r.id);
  const time=(r.hora||'').match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  lines.push('BEGIN:VEVENT','UID:'+texto_(r.id)+'@sevillavgc','DTSTAMP:'+stamp,'SUMMARY:'+texto_(r.tienda+' · '+(r.nombre||r.modalidad)));
  if(+start===+end&&time&&+time[1]<24&&+time[2]<60){
    const tz=r.zona_horaria||'Europe/Madrid';
    const dt=Utilities.parseDate(dia_(start)+' '+time[1].padStart(2,'0')+':'+time[2],tz,'yyyyMMdd HH:mm');
    lines.push('DTSTART:'+Utilities.formatDate(dt,'UTC',"yyyyMMdd'T'HHmmss'Z'"));
  }else{lines.push('DTSTART;VALUE=DATE:'+dia_(start),'DTEND;VALUE=DATE:'+dia_(new Date(+end+86400000)));}
  lines.push('LOCATION:'+texto_(r.tienda),'DESCRIPTION:'+texto_([r.modalidad,r.hora?'Hora: '+r.hora:'Hora por confirmar',r.precio?'Precio: '+r.precio:'',r.inscripcion?'Inscripción: '+r.inscripcion:'',r.ganador?'Ganador: '+r.ganador:''].filter(Boolean).join('\n')));
  if(/^https?:\/\/[^\s]+$/i.test(r.inscripcion||''))lines.push('URL:'+r.inscripcion);
  lines.push('END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(plegar_).join('\r\n')+'\r\n';
}
function doGet(e){const local=e&&e.parameter.tipo==='local';return ContentService.createTextOutput(generar_(leerTorneos_(),local)).setMimeType(ContentService.MimeType.ICAL);}
