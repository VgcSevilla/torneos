(() => {
 const base=window.SEVILLA_VGC_CONFIG?.CALENDAR_FEED_URL;
 if(!base)return;
 let endpoint;try{endpoint=new URL(base);if(endpoint.protocol!=='https:')return;}catch{return;}
 const $=id=>document.getElementById(id);
 function update(){const url=new URL(endpoint);url.searchParams.set('tipo',$('subscription-type').value);const feed=url.href;
 $('subscription-url').value=feed;$('subscription-url').hidden=true;
 $('subscribe-google').href='https://calendar.google.com/calendar/u/0/r?cid='+encodeURIComponent(feed);
 $('subscribe-apple').href=feed.replace(/^https:/,'webcal:');$('subscription-feedback').textContent='';}
 $('subscription-type').addEventListener('change',update);
 $('subscribe-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('subscription-url').value);$('subscription-url').hidden=true;$('subscription-feedback').textContent='URL copiada.';}catch{$('subscription-url').hidden=false;$('subscription-url').focus();$('subscription-url').select();$('subscription-feedback').textContent='Copia manualmente la URL seleccionada.';}});
 update();$('calendar-subscription').hidden=false;
})();
