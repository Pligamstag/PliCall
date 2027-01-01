/* ═══════════════════════════════════════════════════════════════════
   Pli Call — interface d'appel, réglages, traductions
   Fichier reconstitué à partir de : call-ui-part1.js + part2.js + part3.js
   ═══════════════════════════════════════════════════════════════════ */

/* ---------------------------------------------------------------
   SECTION 1 — TRADUCTIONS (LANGS)
   --------------------------------------------------------------- */
const LANGS={
 fr:{name:'Français',mic:'Micro',camera:'Caméra',screen:'Partage',reaction:'Réaction',hand:'Main',leave:'Quitter',chat:'Chat',people:'Participants',options:'Options',settings:'Paramètres',general:'Général',audio:'Audio',video:'Vidéo',notifications:'Notifications',moderator:'Modérateur',fullscreen:'Plein écran',stats:'Statistiques / performance',shortcuts:'Raccourcis clavier',shareAudio:'Partager uniquement l’audio',background:'Arrière-plan',none:'Aucun',blur:'Flou',automatic:'Automatique',manual:'Manuel',nickname:'Pseudo',language:'Langue',volume:'Volume des sons',sounds:'Sons des réactions et de la main levée',messageSound:'Son des messages',toastMessages:'Notifications visuelles des messages',joinNotice:'Notifications d’arrivée',cameraQuality:'Qualité vidéo',speaker:'Haut-parleur',microphone:'Microphone',choose:'Choisir',apply:'Appliquer',close:'Fermer',moderatorOnly:'Commandes modérateur',mute:'Couper le micro',remove:'Exclure',mutedToast:'Le modérateur a coupé votre micro.',langOffer:'Passer en {lang} ?',yes:'Oui',change:'Changer',ping:'ping',loss:'perte',generalInfo:'Langue et nom affiché',settingsTitle:'Préférences de réunion',enable:'Activé',unread:'messages non lus',shareAudioUnsupported:'Le partage audio seul dépend du navigateur et de la source. Choisissez une source audio dans le sélecteur système ; l’audio système n’est pas toujours disponible.',backgroundUnsupported:'Le flou d’arrière-plan temps réel n’est pas pris en charge ici ; aucun effet appliqué.'},
 en:{name:'English',mic:'Microphone',camera:'Camera',screen:'Share',reaction:'React',hand:'Raise hand',leave:'Leave',chat:'Chat',people:'Participants',options:'Options',settings:'Settings',general:'General',audio:'Audio',video:'Video',notifications:'Notifications',moderator:'Moderator',fullscreen:'Fullscreen',stats:'Statistics / performance',shortcuts:'Keyboard shortcuts',shareAudio:'Share audio only',background:'Background',none:'None',blur:'Blur',automatic:'Automatic',manual:'Manual',nickname:'Display name',language:'Language',volume:'Sound volume',sounds:'Reaction and hand sounds',messageSound:'Message sound',toastMessages:'Message toast notifications',joinNotice:'Join notifications',cameraQuality:'Video quality',speaker:'Speaker',microphone:'Microphone',choose:'Select',apply:'Apply',close:'Close',moderatorOnly:'Moderator controls',mute:'Mute microphone',remove:'Remove',mutedToast:'The moderator muted your microphone.',langOffer:'Switch to {lang}?',yes:'Yes',change:'Change',ping:'ping',loss:'loss',generalInfo:'Language and display name',settingsTitle:'Meeting preferences',enable:'Enabled',unread:'unread messages',shareAudioUnsupported:'Audio-only sharing depends on your browser and source. Choose an audio source in the system picker; system audio is not always available.',backgroundUnsupported:'Real-time background blur is not supported here; no effect applied.'},
 es:{name:'Español',mic:'Micrófono',camera:'Cámara',screen:'Pantalla',reaction:'Reacción',hand:'Mano',leave:'Salir',chat:'Chat',people:'Participantes',options:'Opciones',settings:'Ajustes',general:'General',audio:'Audio',video:'Vídeo',notifications:'Notificaciones',moderator:'Moderador',fullscreen:'Pantalla completa',stats:'Estadísticas / rendimiento',shortcuts:'Atajos de teclado',shareAudio:'Compartir solo audio',background:'Fondo',none:'Ninguno',blur:'Desenfoque',automatic:'Automático',manual:'Manual',nickname:'Nombre',language:'Idioma',volume:'Volumen de sonidos',sounds:'Sonidos de reacciones y manos',messageSound:'Sonido de mensajes',toastMessages:'Avisos visuales de mensajes',joinNotice:'Avisos de llegada',cameraQuality:'Calidad de vídeo',speaker:'Altavoz',microphone:'Micrófono',choose:'Elegir',apply:'Aplicar',close:'Cerrar',moderatorOnly:'Controles del moderador',mute:'Silenciar micrófono',remove:'Expulsar',mutedToast:'El moderador ha silenciado tu micrófono.',langOffer:'¿Cambiar a {lang}?',yes:'Sí',change:'Cambiar',ping:'ping',loss:'pérdida',generalInfo:'Idioma y nombre visible',settingsTitle:'Preferencias de reunión',enable:'Activado',unread:'mensajes sin leer',shareAudioUnsupported:'El audio compartido depende del navegador y la fuente; el audio del sistema no siempre está disponible.',backgroundUnsupported:'El desenfoque en tiempo real no está disponible; no se aplicó ningún efecto.'},
 de:{name:'Deutsch',mic:'Mikrofon',camera:'Kamera',screen:'Bildschirm',reaction:'Reaktion',hand:'Hand heben',leave:'Verlassen',chat:'Chat',people:'Teilnehmer',options:'Optionen',settings:'Einstellungen',general:'Allgemein',audio:'Audio',video:'Video',notifications:'Benachrichtigungen',moderator:'Moderator',fullscreen:'Vollbild',stats:'Statistik / Leistung',shortcuts:'Tastenkürzel',shareAudio:'Nur Audio teilen',background:'Hintergrund',none:'Keiner',blur:'Weichzeichnen',automatic:'Automatisch',manual:'Manuell',nickname:'Anzeigename',language:'Sprache',volume:'Tonlautstärke',sounds:'Reaktions- und Handtöne',messageSound:'Nachrichtenton',toastMessages:'Nachrichtenhinweise',joinNotice:'Beitrittshinweise',cameraQuality:'Videoqualität',speaker:'Lautsprecher',microphone:'Mikrofon',choose:'Auswählen',apply:'Anwenden',close:'Schließen',moderatorOnly:'Moderatorsteuerung',mute:'Mikrofon stummschalten',remove:'Entfernen',mutedToast:'Der Moderator hat dein Mikrofon stummgeschaltet.',langOffer:'Zu {lang} wechseln?',yes:'Ja',change:'Ändern',ping:'Ping',loss:'Verlust',generalInfo:'Sprache und Anzeigename',settingsTitle:'Besprechungseinstellungen',enable:'Aktiviert',unread:'ungelesene Nachrichten',shareAudioUnsupported:'Audiofreigabe hängt von Browser und Quelle ab; Systemaudio ist nicht immer verfügbar.',backgroundUnsupported:'Echtzeit-Hintergrundunschärfe wird hier nicht unterstützt.'},
 it:{name:'Italiano',mic:'Microfono',camera:'Fotocamera',screen:'Schermo',reaction:'Reazione',hand:'Alza la mano',leave:'Esci',chat:'Chat',people:'Partecipanti',options:'Opzioni',settings:'Impostazioni',general:'Generale',audio:'Audio',video:'Video',notifications:'Notifiche',moderator:'Moderatore',fullscreen:'Schermo intero',stats:'Statistiche / prestazioni',shortcuts:'Scorciatoie',shareAudio:'Condividi solo audio',background:'Sfondo',none:'Nessuno',blur:'Sfocatura',automatic:'Automatico',manual:'Manuale',nickname:'Nome visualizzato',language:'Lingua',volume:'Volume suoni',sounds:'Suoni reazioni e mano',messageSound:'Suono messaggi',toastMessages:'Avvisi visivi messaggi',joinNotice:'Avvisi partecipanti',cameraQuality:'Qualità video',speaker:'Altoparlante',microphone:'Microfono',choose:'Scegli',apply:'Applica',close:'Chiudi',moderatorOnly:'Controlli moderatore',mute:'Disattiva microfono',remove:'Rimuovi',mutedToast:'Il moderatore ha disattivato il microfono.',langOffer:'Passare a {lang}?',yes:'Sì',change:'Cambia',ping:'ping',loss:'perdita',generalInfo:'Lingua e nome visualizzato',settingsTitle:'Preferenze riunione',enable:'Attivato',unread:'messaggi non letti',shareAudioUnsupported:'La condivisione audio dipende da browser e sorgente; l’audio di sistema non è sempre disponibile.',backgroundUnsupported:'Sfocatura in tempo reale non supportata.'},
 pt:{name:'Português',mic:'Microfone',camera:'Câmara',screen:'Ecrã',reaction:'Reação',hand:'Levantar a mão',leave:'Sair',chat:'Chat',people:'Participantes',options:'Opções',settings:'Definições',general:'Geral',audio:'Áudio',video:'Vídeo',notifications:'Notificações',moderator:'Moderador',fullscreen:'Ecrã inteiro',stats:'Estatísticas / desempenho',shortcuts:'Atalhos de teclado',shareAudio:'Partilhar só áudio',background:'Fundo',none:'Nenhum',blur:'Desfoque',automatic:'Automático',manual:'Manual',nickname:'Nome apresentado',language:'Idioma',volume:'Volume dos sons',sounds:'Sons de reação e mão',messageSound:'Som das mensagens',toastMessages:'Avisos visuais de mensagens',joinNotice:'Avisos de entrada',cameraQuality:'Qualidade de vídeo',speaker:'Altifalante',microphone:'Microfone',choose:'Escolher',apply:'Aplicar',close:'Fechar',moderatorOnly:'Controlos do moderador',mute:'Silenciar microfone',remove:'Remover',mutedToast:'O moderador silenciou o seu microfone.',langOffer:'Mudar para {lang}?',yes:'Sim',change:'Alterar',ping:'ping',loss:'perda',generalInfo:'Idioma e nome apresentado',settingsTitle:'Preferências da reunião',enable:'Ativado',unread:'mensagens por ler',shareAudioUnsupported:'A partilha de áudio depende do navegador e da origem; o áudio do sistema pode não estar disponível.',backgroundUnsupported:'Desfoque em tempo real não suportado.'},
 nl:{name:'Nederlands',mic:'Microfoon',camera:'Camera',screen:'Scherm',reaction:'Reactie',hand:'Hand opsteken',leave:'Verlaten',chat:'Chat',people:'Deelnemers',options:'Opties',settings:'Instellingen',general:'Algemeen',audio:'Audio',video:'Video',notifications:'Meldingen',moderator:'Moderator',fullscreen:'Volledig scherm',stats:'Statistieken / prestaties',shortcuts:'Sneltoetsen',shareAudio:'Alleen audio delen',background:'Achtergrond',none:'Geen',blur:'Vervagen',automatic:'Automatisch',manual:'Handmatig',nickname:'Weergavenaam',language:'Taal',volume:'Geluidsvolume',sounds:'Reactie- en handgeluiden',messageSound:'Berichtgeluid',toastMessages:'Visuele berichtmeldingen',joinNotice:'Deelnamemeldingen',cameraQuality:'Videokwaliteit',speaker:'Luidspreker',microphone:'Microfoon',choose:'Kiezen',apply:'Toepassen',close:'Sluiten',moderatorOnly:'Moderatorbediening',mute:'Microfoon dempen',remove:'Verwijderen',mutedToast:'De moderator heeft je microfoon gedempt.',langOffer:'Overschakelen naar {lang}?',yes:'Ja',change:'Wijzigen',ping:'ping',loss:'verlies',generalInfo:'Taal en weergavenaam',settingsTitle:'Vergadervoorkeuren',enable:'Ingeschakeld',unread:'ongelezen berichten',shareAudioUnsupported:'Audiodeling hangt af van browser en bron; systeemgeluid is niet altijd beschikbaar.',backgroundUnsupported:'Realtime achtergrondvervaging wordt hier niet ondersteund.'},
 ar:{name:'العربية',mic:'الميكروفون',camera:'الكاميرا',screen:'الشاشة',reaction:'تفاعل',hand:'رفع اليد',leave:'مغادرة',chat:'الدردشة',people:'المشاركون',options:'خيارات',settings:'الإعدادات',general:'عام',audio:'الصوت',video:'الفيديو',notifications:'الإشعارات',moderator:'المشرف',fullscreen:'ملء الشاشة',stats:'الإحصاءات / الأداء',shortcuts:'اختصارات لوحة المفاتيح',shareAudio:'مشاركة الصوت فقط',background:'الخلفية',none:'بدون',blur:'تمويه',automatic:'تلقائي',manual:'يدوي',nickname:'الاسم المعروض',language:'اللغة',volume:'مستوى الصوت',sounds:'أصوات التفاعل ورفع اليد',messageSound:'صوت الرسائل',toastMessages:'تنبيهات مرئية للرسائل',joinNotice:'تنبيهات الانضمام',cameraQuality:'جودة الفيديو',speaker:'مكبر الصوت',microphone:'الميكروفون',choose:'اختيار',apply:'تطبيق',close:'إغلاق',moderatorOnly:'أدوات المشرف',mute:'كتم الميكروفون',remove:'إزالة',mutedToast:'قام المشرف بكتم الميكروفون.',langOffer:'التبديل إلى {lang}؟',yes:'نعم',change:'تغيير',ping:'زمن الاستجابة',loss:'فقد',generalInfo:'اللغة والاسم',settingsTitle:'تفضيلات الاجتماع',enable:'مفعّل',unread:'رسائل غير مقروءة',shareAudioUnsupported:'تعتمد مشاركة الصوت على المتصفح والمصدر؛ قد لا يتوفر صوت النظام.',backgroundUnsupported:'تمويه الخلفية المباشر غير مدعوم هنا.'}
};

let appLang='fr',unreadCount=0,notificationSettings={messageSound:true,toasts:true,arrivals:true},activeSettingsTab='general',audioShareStream=null,originalAudioTrack=null;
function tr(k){return (LANGS[appLang]&&LANGS[appLang][k])||LANGS.fr[k]||k}
function savedLang(){try{return localStorage.getItem('pliLang')||''}catch(e){return ''}}
function initLanguage(){let saved=savedLang(),browser=(navigator.language||'fr').split('-')[0].toLowerCase();appLang=(LANGS[saved]?saved:'fr');if(saved&&LANGS[saved])applyTranslations();else if(browser!=='fr'&&LANGS[browser])offerLanguage(browser);else applyTranslations()}
function offerLanguage(code){const e=$('languageBanner');e.innerHTML=`${tr('langOffer').replace('{lang}',LANGS[code].name)} <button onclick="acceptLanguage('${code}')">${tr('yes')}</button> <button onclick="acceptLanguage('${code}')">${tr('change')}</button> <button onclick="this.parentNode.classList.add('hidden')">✕</button>`;e.classList.remove('hidden');e.dataset.language=code}
function acceptLanguage(code){appLang=code;try{localStorage.setItem('pliLang',code)}catch(e){}; $('languageBanner').classList.add('hidden');applyTranslations()}
function applyTranslations(){document.documentElement.lang=appLang;document.documentElement.dir=appLang==='ar'?'rtl':'ltr';document.querySelectorAll('#bar .lbl').forEach((x,i)=>{const keys=['mic','camera','screen','reaction','hand','leave'];if(keys[i])x.textContent=tr(keys[i])});if($('btnReaction'))$('btnReaction').querySelector('.lbl').textContent=tr('reaction');($('chatFloat').querySelector('.ctrl-lbl')||$('chatFloat').querySelector('span')).textContent=tr('chat');$('chatFloat').setAttribute('aria-label',tr('chat'));$('peoplePanel').querySelector('.chat-head b').textContent=tr('people');$('chatPanel').querySelector('.chat-head b').textContent=tr('chat');$('btnMic').title=tr('mic')+' (M)';$('btnCam').title=tr('camera')+' (V)';$('btnScreen').title=tr('screen')+' (E)';$('btnHand').title=tr('hand')+' (H)';$('chatInput').placeholder=appLang==='fr'?'Écrire un message…':appLang==='en'?'Write a message…':tr('chat')+'…';document.querySelector('#settingsModal h2').textContent=tr('settings');document.querySelectorAll('.settings-tabs button').forEach(b=>b.textContent=tr(b.dataset.tab));const labels={general:tr('general'),audio:tr('audio'),video:tr('video'),notifications:tr('notifications')};document.querySelectorAll('.settings-tabs button').forEach(b=>b.textContent=labels[b.dataset.tab]||b.textContent);document.querySelector('#shortcutsModal h2').textContent=tr('shortcuts');updateNetBadge();}
function toast(msg){const t=document.createElement('div');t.className='toast';t.textContent=msg;$('toastRegion').append(t);setTimeout(()=>t.remove(),4200)}
function updateMicIndicators(){const self=$('selfMicStatus'),remote=$('remoteMicStatus');self.classList.toggle('hidden',isMicOn);remote.classList.toggle('hidden',remoteMicOn!==false);$('btnMic').classList.toggle('off',!isMicOn)}
const _toggleMicUI=toggleMic;toggleMic=async function(){await _toggleMicUI();sendMicState();updateMicIndicators()};
let remoteMicOn=true;function sendMicState(){if(dataConn&&dataConn.open)dataConn.send({type:'mic',value:isMicOn})}
const _setupDataUI=setupData;setupData=function(conn){_setupDataUI(conn);const old=conn.on&&conn.on.bind(conn);conn.on('open',()=>{sendMicState()})};
const _handleDataUI=handleData;handleData=function(d){_handleDataUI(d);if(d.type==='mic'){remoteMicOn=!!d.value;updateMicIndicators()}if(d.type==='moderator-mute'){if(isMicOn)toggleMic();toast(tr('mutedToast'))}if(d.type==='moderator-remove'){toast('Vous avez été exclu de la réunion.');setTimeout(()=>hangup(),800)}if(d.type==='hello'){if(typeof updateParticipantCount==='function')updateParticipantCount();else $('participantCount').textContent='2';if(notificationSettings.arrivals)toast(`${d.value||remoteName} a rejoint l’appel`);}if(d.type==='bye'&&typeof updateParticipantCount==='function')updateParticipantCount()};
const _toggleCamUI=toggleCam;toggleCam=async function(){await _toggleCamUI();updateMicIndicators()};
const _hangupUI=hangup;hangup=function(){_hangupUI();unreadCount=0;updateUnread();remoteMicOn=true;updateMicIndicators()};
function updateUnread(){const b=$('unreadBadge');b.textContent=String(unreadCount);b.classList.toggle('hidden',!unreadCount)}
const _toggleChatUI=toggleChat;toggleChat=function(){_toggleChatUI();if($('chatPanel').classList.contains('open')){unreadCount=0;updateUnread();$('chatInput').focus()}};
const _addMsgUI=addChatMsg;addChatMsg=function(a,t,self=false){_addMsgUI(a,t,self);if(!self&&!$('chatPanel').classList.contains('open')){unreadCount++;updateUnread();if(notificationSettings.toasts)toast(`${a}: ${t}`)}};
async function openDeviceMenu(ev,kind){ev.stopPropagation();const box=$('deviceMenu');box.innerHTML='<div class="device-head">'+(kind==='audioinput'?tr('microphone'):kind==='videoinput'?tr('camera'):tr('speaker'))+'</div>';try{const devices=await navigator.mediaDevices.enumerateDevices();const wanted=devices.filter(d=>d.kind===kind);wanted.forEach((d,i)=>{const b=document.createElement('button');b.textContent=d.label||`${tr('choose')} ${i+1}`;b.onclick=()=>{box.classList.add('hidden');if(kind==='audiooutput')selectSpeaker(d.deviceId);else changeDevice(kind,d.deviceId)};box.append(b)});if(kind==='audioinput'&&'setSinkId'in HTMLMediaElement.prototype){const title=document.createElement('div');title.className='device-head';title.textContent=tr('speaker');box.append(title);devices.filter(d=>d.kind==='audiooutput').forEach((d,i)=>{const b=document.createElement('button');b.textContent=d.label||`${tr('speaker')} ${i+1}`;b.onclick=()=>{box.classList.add('hidden');selectSpeaker(d.deviceId)};box.append(b)})}}catch(e){box.append(Object.assign(document.createElement('p'),{textContent:e.message}))}box.classList.remove('hidden');const r=ev.currentTarget.getBoundingClientRect();box.style.left=Math.min(innerWidth-280,r.left)+'px';box.style.bottom=(innerHeight-r.top+6)+'px'}
async function changeDevice(kind,id){if(!localStream)return;let s;try{const constraints=kind==='audioinput'?{audio:{deviceId:{exact:id}}}:{video:{deviceId:{exact:id}}};s=await navigator.mediaDevices.getUserMedia(constraints);const track=kind==='audioinput'?s.getAudioTracks()[0]:s.getVideoTracks()[0];if(!track)throw new Error('Track unavailable');const sender=currentCall?.peerConnection?.getSenders().find(x=>x.track&&x.track.kind===track.kind);if(sender)await sender.replaceTrack(track);const old=kind==='audioinput'?localStream.getAudioTracks():localStream.getVideoTracks();old.forEach(t=>{localStream.removeTrack(t);t.stop()});localStream.addTrack(track);if(kind==='audioinput'){track.enabled=isMicOn;sendMicState()}else{if(placeholderVideoTrack){localStream.removeTrack(placeholderVideoTrack);placeholderVideoTrack.stop();placeholderVideoTrack=null}isCamOn=true;track.enabled=true;$('local').srcObject=localStream;$('local').style.display='block';$('selfAvatar').style.display='none';sendCamState()}toast(tr('apply')+' ✓')}catch(e){if(s)s.getTracks().forEach(t=>t.stop());showMediaToast(mediaErrorMessage(e))}}
async function selectSpeaker(id){if(!('setSinkId'in HTMLMediaElement.prototype))return toast('Sélection du haut-parleur non prise en charge');for(const idv of ['remote'])try{await $(idv).setSinkId(id)}catch(e){toast(e.message)}}
function toggleQualityPanel(){ $('qualityPanel').classList.toggle('show') }
function setQualityMode(manual){if(typeof qc==='undefined')return;qc.manual=manual;$('manualQuality').disabled=!manual;$('autoQuality').checked=!manual;if(manual)applyManualResolution(Number($('manualQuality').value));else{qc.max=qc.saver?1:7;qc.applied='';qc.appliedByPc=new WeakMap();const t=typeof realVideoTrack==='function'?realVideoTrack():null;if(t&&t.applyConstraints)t.applyConstraints({width:{ideal:1280},height:{ideal:720}}).catch(()=>{});if(typeof updateNetBadge==='function')updateNetBadge()}}
async function applyManualResolution(height){if(typeof qc==='undefined')return;qc.manual=true;qc.manualHeight=height;let pc=currentCall?.peerConnection;if(pc){const sender=pc.getSenders().find(s=>s.track?.kind==='video');if(sender?.track){const width=Math.round(height*16/9);try{await sender.track.applyConstraints({width:{ideal:width},height:{ideal:height}})}catch(e){}try{const p=sender.getParameters();if(!p.encodings)p.encodings=[{}];p.encodings.forEach(x=>{x.maxBitrate=({120:60000,240:180000,360:380000,480:650000,720:1200000,1080:2200000})[height]});await sender.setParameters(p)}catch(e){}}}updateNetBadge()}
function openSettings(tab='general'){activeSettingsTab=tab;renderSettings();$('settingsModal').classList.remove('hidden');$('menu').classList.remove('show')}
function settingsTab(tab){activeSettingsTab=tab;renderSettings()}
function renderSettings(){document.querySelectorAll('.settings-tabs button').forEach(b=>b.classList.toggle('selected',b.dataset.tab===activeSettingsTab));const c=$('settingsContent');if(activeSettingsTab==='general'){c.innerHTML=`<label>${tr('nickname')}<input id="prefName" value="${escapeHtml(myName)}"></label><label>${tr('language')}<select id="prefLang">${Object.keys(LANGS).map(k=>`<option value="${k}" ${k===appLang?'selected':''}>${LANGS[k].name}</option>`).join('')}</select></label><p>${tr('generalInfo')}</p>`;c.querySelector('#prefName').onchange=e=>{myName=e.target.value.trim()||myName;$('selfLabel').textContent=myName;try{localStorage.setItem('pliPseudo',myName)}catch(x){}const me=roomMembers.get(localMemberId);if(me)me.name=myName;if(typeof sendRoomPacketToAll==='function')sendRoomPacketToAll({type:'hello',member:localMemberId,value:myName});if(typeof renderPeople==='function')renderPeople()};c.querySelector('#prefLang').onchange=e=>{appLang=e.target.value;try{localStorage.setItem('pliLang',appLang)}catch(x){}applyTranslations();renderSettings()}}
else if(activeSettingsTab==='audio'){c.innerHTML=`<label>${tr('microphone')}<select id="prefMic"></select></label><label>${tr('speaker')}<select id="prefOutput"></select></label><label><input id="prefSounds" type="checkbox" ${uiSoundsEnabled?'checked':''}> ${tr('sounds')}</label><label>${tr('volume')}<input id="prefVolume" type="range" min="0" max="100" value="${Math.round(uiSoundVolume*100)}"></label>`;fillDeviceSelect('audioinput','prefMic');fillDeviceSelect('audiooutput','prefOutput');$('prefMic').onchange=e=>changeDevice('audioinput',e.target.value);$('prefOutput').onchange=e=>selectSpeaker(e.target.value);$('prefSounds').onchange=e=>{setUiSoundsEnabled(e.target.checked);if(e.target.checked&&typeof playUiSound==='function')playUiSound('message')};$('prefVolume').oninput=e=>setUiSoundVolume(e.target.value);$('prefVolume').onchange=()=>{if(typeof playUiSound==='function')playUiSound('message')}}
else if(activeSettingsTab==='video'){c.innerHTML=`<label>${tr('camera')}<select id="prefCam"></select></label><label>${tr('cameraQuality')}<select id="prefResolution">${[120,240,360,480,720,1080].map(n=>`<option value="${n}">${n}p</option>`).join('')}</select></label><label><input type="checkbox" id="prefAuto" ${qc.manual?'':'checked'}> ${tr('automatic')}</label><label><input type="checkbox" id="prefMirror" ${localStorage.getItem('pliMirror')!=='false'?'checked':''}> ${appLang==='fr'?'Miroir (aperçu local)':'Mirror (local preview)'}</label><label>${appLang==='fr'?'Arrière-plan':'Background'}<select id="prefBackground"><option value="none">${tr('none')}</option><option value="blur">${tr('blur')} (aperçu)</option></select></label>`;fillDeviceSelect('videoinput','prefCam');$('prefCam').onchange=e=>changeDevice('videoinput',e.target.value);$('prefResolution').value=String(qc.manualHeight||360);$('prefResolution').onchange=e=>{ $('autoQuality').checked=false;setQualityMode(true);applyManualResolution(+e.target.value)};$('prefAuto').onchange=e=>setQualityMode(!e.target.checked);$('prefMirror').onchange=e=>setMirror(e.target.checked);$('prefBackground').value=localStorage.getItem('pliVideoPreview')||'none';$('prefBackground').onchange=e=>setVideoPreview(e.target.value);if(window.applyMirror)applyMirror();$('local').style.filter=localStorage.getItem('pliVideoPreview')==='blur'?'blur(3px)':'';}
else if(activeSettingsTab==='notifications'){c.innerHTML=`<label><input type="checkbox" id="notifSound" ${notificationSettings.messageSound?'checked':''}> ${tr('messageSound')}</label><label><input type="checkbox" id="notifToast" ${notificationSettings.toasts?'checked':''}> ${tr('toastMessages')}</label><label><input type="checkbox" id="notifJoin" ${notificationSettings.arrivals?'checked':''}> ${tr('joinNotice')}</label>`;$('notifSound').onchange=e=>notificationSettings.messageSound=e.target.checked;$('notifToast').onchange=e=>notificationSettings.toasts=e.target.checked;$('notifJoin').onchange=e=>notificationSettings.arrivals=e.target.checked}
}
async function fillDeviceSelect(kind,id){const sel=$(id);if(!navigator.mediaDevices?.enumerateDevices)return;const ds=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind===kind);sel.innerHTML=ds.map((d,i)=>`<option value="${escapeHtml(d.deviceId)}">${escapeHtml(d.label||`${tr('choose')} ${i+1}`)}</option>`).join('')||`<option value="">—</option>`}
function closeModal(id){$(id).classList.add('hidden')}
function openShortcuts(){const list=[['M',tr('mic')],['V',tr('camera')],['E',tr('screen')],['C',tr('chat')],['P',tr('people')],['R',tr('reaction')],['H',tr('hand')],['F',tr('fullscreen')],['?',tr('shortcuts')]];$('shortcutList').innerHTML=list.map(x=>`<p><kbd>${x[0]}</kbd> ${x[1]}</p>`).join('');$('shortcutsModal').classList.remove('hidden')}
function openStats(){const fmt=(x,n)=>x==null?'—':n==='loss'?Math.round(x*100)+' %':Math.round(x*1000)+' ms';$('statsContent').textContent=`ICE: ${currentCall?.peerConnection?.iceConnectionState||'—'}\nPing: ${fmt(qc.rtt)}\nPerte: ${fmt(qc.loss,'loss')}\nNiveau: ${typeof qc!=='undefined'?LADDER[qc.level]?.name:'—'}\nMode: ${qc.manual?'Manuel':'Automatique'}`;$('statsModal').classList.remove('hidden')}
function openStats(){openStatsPanel()};function openStatsPanel(){const fmt=(x,n)=>x==null?'—':n==='loss'?Math.round(x*100)+' %':Math.round(x*1000)+' ms';$('statsContent').textContent=`ICE: ${currentCall?.peerConnection?.iceConnectionState||'—'}\nPing: ${fmt(qc.rtt)}\nPerte: ${fmt(qc.loss,'loss')}\nNiveau: ${LADDER[qc.level]?.name||'—'}\nMode: ${qc.manual?'Manuel':'Automatique'}`;$('statsModal').classList.remove('hidden')}
async function shareAudioOnly(){if(audioShareStream){const sender=currentCall?.peerConnection?.getSenders().find(x=>x.track?.kind==='audio');if(sender&&originalAudioTrack)await sender.replaceTrack(originalAudioTrack);audioShareStream.getTracks().forEach(t=>t.stop());audioShareStream=null;originalAudioTrack=null;toast('Partage audio arrêté');return}if(!navigator.mediaDevices?.getDisplayMedia){toast(tr('shareAudioUnsupported'));return}try{audioShareStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});const audio=audioShareStream.getAudioTracks()[0];if(!audio){audioShareStream.getTracks().forEach(t=>t.stop());audioShareStream=null;toast(tr('shareAudioUnsupported'));return}const sender=currentCall?.peerConnection?.getSenders().find(x=>x.track?.kind==='audio');originalAudioTrack=sender?.track||localStream?.getAudioTracks()[0]||null;if(sender)await sender.replaceTrack(audio);audioShareStream.getVideoTracks().forEach(t=>t.stop());audio.onended=()=>shareAudioOnly();toast('Partage audio activé')}catch(e){audioShareStream=null;toast(tr('shareAudioUnsupported'))}}
function setBackground(){const v=$('local');if(!v)return;const mode=v.style.filter?'none':'blur';setVideoPreview(mode);toast(mode==='blur'?'Flou activé sur l’aperçu local':'Arrière-plan réinitialisé')}
function moderate(action){if(!isHost){toast('Réservé à l’hôte');return}if(!dataConn?.open){toast('Participant non connecté');return}dataConn.send({type:'moderator-'+(action==='mute'?'mute':'remove')});toast(action==='mute'?tr('mute')+' ✓':tr('remove')+' ✓')}
function handleKeys(e){if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;if(e.target.matches('input,textarea,select,[contenteditable="true"]'))return;const k=e.key.toLowerCase();if(k==='?'){openShortcuts();return}const f={m:toggleMic,v:toggleCam,e:toggleScreen,c:toggleChat,p:togglePeople,r:toggleEmoji,h:toggleHand,f:toggleFull};if(f[k]){e.preventDefault();f[k]()}}
document.addEventListener('keydown',handleKeys);
window.addEventListener('DOMContentLoaded',()=>{initLanguage();$('autoQuality').onchange=e=>setQualityMode(!e.target.checked);$('manualQuality').onchange=e=>applyManualResolution(+e.target.value);;const old=updateNetBadge;updateNetBadge=function(){old();const stats=$('qualityStats');if(stats)stats.textContent=`${tr('ping')} ${qc.rtt==null?'—':Math.round(qc.rtt*1000)+' ms'} · ${tr('loss')} ${qc.loss==null?'—':Math.round(qc.loss*100)+' %'}`};updateNetBadge();const settings=$('menu');if(settings){settings.querySelectorAll('.sound-setting').forEach(x=>x.remove())}});

/* Compléments de traduction utilisés par les interfaces et messages dynamiques. */
const I18N_EXTRA={
 fr:{ban:'Bannir',unban:'Débannir',banHelp:'Bannir un participant depuis sa ligne dans la liste des participants.',banDenied:'Votre accès à cette réunion a été refusé : vous avez été banni par l’hôte.',noBans:'Aucun participant banni.',noDevices:'Aucun périphérique disponible.',selectParticipant:'Choisissez un participant.',me:'moi',host:'Hôte',waiting:'En attente d’un participant…',removedToast:'Vous avez été exclu de la réunion.',joinCall:'Rejoindre Pli Call',yourName:'Votre pseudo',meetingName:'Nom de l’appel (facultatif)',meetingCode:'Code de la réunion',createMeeting:'Créer une réunion',joinMeeting:'Rejoindre une réunion',inviteLink:'Copier le lien d’invitation',send:'Envoyer',callOnlyAudio:'Partager uniquement l’audio'},
 en:{ban:'Ban',unban:'Unban',banHelp:'Ban a participant from their row in the participants list.',banDenied:'Access denied: the host has banned you from this meeting.',noBans:'No banned participants.',noDevices:'No devices available.',selectParticipant:'Select a participant.',me:'me',host:'Host',waiting:'Waiting for a participant…',removedToast:'You were removed from the meeting.',joinCall:'Join Pli Call',yourName:'Your name',meetingName:'Meeting name (optional)',meetingCode:'Meeting code',createMeeting:'Create meeting',joinMeeting:'Join meeting',inviteLink:'Copy invitation link',send:'Send',callOnlyAudio:'Share audio only'},
 es:{ban:'Bloquear',unban:'Desbloquear',banHelp:'Bloquea a alguien desde su fila en la lista de participantes.',banDenied:'Acceso denegado: el anfitrión te ha bloqueado en esta reunión.',noBans:'No hay participantes bloqueados.',noDevices:'No hay dispositivos disponibles.',selectParticipant:'Selecciona a un participante.',me:'yo',host:'Anfitrión',waiting:'Esperando a un participante…',removedToast:'Te han expulsado de la reunión.',joinCall:'Entrar en Pli Call',yourName:'Tu nombre',meetingName:'Nombre de la reunión (opcional)',meetingCode:'Código de la reunión',createMeeting:'Crear reunión',joinMeeting:'Unirse a una reunión',inviteLink:'Copiar enlace de invitación',send:'Enviar',callOnlyAudio:'Compartir solo audio'},
 de:{ban:'Sperren',unban:'Entsperren',banHelp:'Teilnehmende über ihre Zeile in der Teilnehmerliste sperren.',banDenied:'Zugriff verweigert: Der Gastgeber hat dich für dieses Meeting gesperrt.',noBans:'Keine gesperrten Teilnehmenden.',noDevices:'Keine Geräte verfügbar.',selectParticipant:'Bitte eine Person auswählen.',me:'ich',host:'Gastgeber',waiting:'Warte auf eine Person…',removedToast:'Du wurdest aus dem Meeting entfernt.',joinCall:'Pli Call beitreten',yourName:'Dein Name',meetingName:'Meetingname (optional)',meetingCode:'Meetingcode',createMeeting:'Meeting erstellen',joinMeeting:'Meeting beitreten',inviteLink:'Einladungslink kopieren',send:'Senden',callOnlyAudio:'Nur Audio teilen'},
 it:{ban:'Blocca',unban:'Sblocca',banHelp:'Blocca una persona dalla sua riga nell’elenco dei partecipanti.',banDenied:'Accesso negato: l’organizzatore ti ha bloccato da questa riunione.',noBans:'Nessun partecipante bloccato.',noDevices:'Nessun dispositivo disponibile.',selectParticipant:'Seleziona un partecipante.',me:'io',host:'Organizzatore',waiting:'In attesa di un partecipante…',removedToast:'Sei stato rimosso dalla riunione.',joinCall:'Entra in Pli Call',yourName:'Il tuo nome',meetingName:'Nome della riunione (facoltativo)',meetingCode:'Codice della riunione',createMeeting:'Crea riunione',joinMeeting:'Entra in una riunione',inviteLink:'Copia il link di invito',send:'Invia',callOnlyAudio:'Condividi solo audio'},
 pt:{ban:'Banir',unban:'Desbanir',banHelp:'Bane um participante pela respetiva linha na lista de participantes.',banDenied:'Acesso recusado: o anfitrião baniu-te desta reunião.',noBans:'Não há participantes banidos.',noDevices:'Não há dispositivos disponíveis.',selectParticipant:'Seleciona um participante.',me:'eu',host:'Anfitrião',waiting:'À espera de um participante…',removedToast:'Foste removido da reunião.',joinCall:'Entrar no Pli Call',yourName:'O teu nome',meetingName:'Nome da reunião (opcional)',meetingCode:'Código da reunião',createMeeting:'Criar reunião',joinMeeting:'Entrar numa reunião',inviteLink:'Copiar ligação de convite',send:'Enviar',callOnlyAudio:'Partilhar só áudio'},
 nl:{ban:'Blokkeren',unban:'Deblokkeren',banHelp:'Blokkeer een deelnemer via diens regel in de deelnemerslijst.',banDenied:'Toegang geweigerd: de host heeft je voor deze vergadering geblokkeerd.',noBans:'Geen geblokkeerde deelnemers.',noDevices:'Geen apparaten beschikbaar.',selectParticipant:'Selecteer een deelnemer.',me:'ik',host:'Host',waiting:'Wachten op een deelnemer…',removedToast:'Je bent uit de vergadering verwijderd.',joinCall:'Deelnemen aan Pli Call',yourName:'Je naam',meetingName:'Vergadernaam (optioneel)',meetingCode:'Vergadercode',createMeeting:'Vergadering starten',joinMeeting:'Deelnemen aan vergadering',inviteLink:'Uitnodigingslink kopiëren',send:'Verzenden',callOnlyAudio:'Alleen audio delen'},
 ar:{ban:'حظر',unban:'إلغاء الحظر',banHelp:'احظر مشاركًا من صفه في قائمة المشاركين.',banDenied:'رُفض الدخول: قام المضيف بحظرك من هذا الاجتماع.',noBans:'لا يوجد مشاركون محظورون.',noDevices:'لا توجد أجهزة متاحة.',selectParticipant:'اختر مشاركًا.',me:'أنا',host:'المضيف',waiting:'بانتظار مشارك…',removedToast:'تمت إزالتك من الاجتماع.',joinCall:'الانضمام إلى Pli Call',yourName:'اسمك',meetingName:'اسم الاجتماع (اختياري)',meetingCode:'رمز الاجتماع',createMeeting:'إنشاء اجتماع',joinMeeting:'الانضمام إلى اجتماع',inviteLink:'نسخ رابط الدعوة',send:'إرسال',callOnlyAudio:'مشاركة الصوت فقط'}
}; Object.keys(LANGS).forEach(l=>Object.assign(LANGS[l],I18N_EXTRA[l]));
const _translateExtended=applyTranslations;
applyTranslations=function(){_translateExtended();const set=(sel,key)=>document.querySelectorAll(sel).forEach(e=>{if(e.dataset.i18n)e.textContent=tr(e.dataset.i18n)});const name=$('name');if(name)name.placeholder=tr('yourName');const code=$('code');if(code)code.placeholder='Ex: AB12CD';const form=$('chatForm');const sendBtn=form?.querySelector('button[type="submit"],button.btn.primary');if(sendBtn)sendBtn.textContent=tr('send');const title=document.querySelector('#join .brand h2');if(title)title.textContent=tr('joinCall');const landing=$('callName');if(landing){landing.placeholder=tr('meetingName');const l=landing.closest('label');if(l?.firstElementChild)l.firstElementChild.textContent=tr('meetingName');}const bp=$('btnPeople');if(bp){const l=bp.querySelector('.ctrl-lbl');if(l)l.textContent=tr('people');bp.setAttribute('aria-label',tr('people'));bp.title=tr('people');}};


/* ---------------------------------------------------------------
   SECTION 2 — CORRECTIFS MESH, MODÉRATION, TUILES ET POPUPS
   --------------------------------------------------------------- */
const meshCalls = new Map(), meshStreams = new Map(), meshTiles = new Map();
const bannedMembers = new Map();
let currentParticipant = null;
const normalizeBanName = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase();
const bannedName = name => [...bannedMembers.values()].some(x => x.name && normalizeBanName(x.name) === normalizeBanName(name));
const allConnections = () => [...roomDataConnections.values()].filter(c=>c?.open);
function sendRoomPacket(packet, exceptPeer) { const seen=new Set(); for (const c of allConnections()) { if (c.peer === exceptPeer) continue; const m=typeof getMemberByPeer==='function'?getMemberByPeer(c.peer):null; const key=m?m.id:c.peer; if (seen.has(key)) continue; seen.add(key); try { c.send(packet); } catch (_) {} } }
function getMemberByPeer(pid) { return [...roomMembers.values()].find(m=>m.peerId===pid); }
function ensurePeerMesh() {
  if (!peer || peer.destroyed || !localStream) return;
  for (const m of roomMembers.values()) {
    if (!m.peerId || m.id===localMemberId || meshCalls.has(m.peerId) || m.peerId===peer.id) continue;
    const self=roomMembers.get(localMemberId); if(self && Number(self.order)>Number(m.order)) continue;
    try { const c=peer.connect(m.peerId,{reliable:true}); c._meshDirect=true; setupData(c); const call=peer.call(m.peerId,localStream); if(call){meshCalls.set(m.peerId,call);attachRemote(call);} } catch(e){console.warn('Mesh pair creation failed',e);}
  }
}
function setupData(conn) {
  if (!conn || roomDataConnections.get(conn.peer)===conn) return;
  roomDataConnections.set(conn.peer,conn); dataConn=conn;
  conn.on('open',()=>{
    const me=roomMembers.get(localMemberId); if(me){me.peerId=peer?.id||me.peerId;me.isHost=isHost;}
    try { conn.send({type:conn._meshDirect?'direct-hello':'hello',member:localMemberId,value:myName,order:me?.order||0,isHost, bans:[...bannedMembers]}); } catch(_){}
    if(isHost) sendRoomState(conn);
    try{conn.send({type:'mic',value:isMicOn,member:localMemberId});conn.send({type:'cam',value:isCamOn,member:localMemberId});}catch(_){}
    ensurePeerMesh();
  });
  conn.on('data',d=>handleRoomData(d,conn));
  conn.on('close',()=>{
    if(roomDataConnections.get(conn.peer)===conn)roomDataConnections.delete(conn.peer);
    if(dataConn===conn)dataConn=allConnections()[0]||null;
    const gone=getMemberByPeer(conn.peer); if(gone && isHost){roomMembers.delete(gone.id);broadcastRoomState();}
    if(conn.peer==='pli-'+roomCode&&!isHost&&!intentionalHangup&&!approvalRefusedPending&&!waitingForApproval)handleHostLost('canal hôte fermé');
  });
  conn.on('error',e=>console.warn('Data mesh',e));
}
function sendRoomState(target) {
 const packet={type:'room-state',members:sortedMembers().map(m=>({...m})),bans:[...bannedMembers.entries()]};
 if(target?.open){try{target.send(packet)}catch(_){}} else sendRoomPacket(packet);
}
function broadcastRoomState(){if(isHost)sendRoomState(null)}
function handleRoomData(d,conn){
 if(!d||typeof d!=='object')return;
 if(d.type==='direct-hello'){if(d.member&&d.member!==localMemberId){if(!roomMembers.has(d.member))roomMembers.set(d.member,{id:d.member,name:String(d.value||'Anonyme'),peerId:conn.peer,order:Number(d.order)||++nextJoinOrder});}return;}
 if(d.type==='hello'){
   if(!d.member||d.member===localMemberId)return;
   const old=roomMembers.get(d.member), rec={id:String(d.member),peerId:conn.peer,name:String(d.value||'Anonyme'),isHost:!!d.isHost,order:Number(d.order)||old?.order||++nextJoinOrder};
   if(isHost && (bannedMembers.has(rec.id)||bannedName(rec.name))){try{conn.send({type:'join-denied',message:tr('banDenied')})}catch(_){};setTimeout(()=>conn.close(),120);return;}
   roomMembers.set(rec.id,rec);nextJoinOrder=Math.max(nextJoinOrder,rec.order);
   if(Array.isArray(d.bans)) for(const [k,v] of d.bans) if(k&&v)bannedMembers.set(k,v);
   if(isHost)broadcastRoomState();
   else if(d.isHost && !roomMembers.has(d.member)) roomMembers.set(rec.id,rec);
   handleData(d,conn); updateParticipantCount();renderPeople?.();ensurePeerMesh();return;
 }
 if(d.type==='join-denied'){toast(d.message||tr('banDenied'));setTimeout(()=>hangup(),500);return;}
 if(d.type==='room-state'){
   if(isHost)return;
   if(Array.isArray(d.members)){
    const incoming=new Set(d.members.filter(m=>m?.id).map(m=>String(m.id)));
    for(const [id,m] of [...roomMembers])if(id!==localMemberId&&!incoming.has(id)){roomMembers.delete(id);const tile=meshTiles.get(m.peerId);if(tile){tile.remove();meshTiles.delete(m.peerId)}meshStreams.delete(m.peerId);try{meshCalls.get(m.peerId)?.close()}catch(_){}}
    for(const m of d.members)if(m?.id){roomMembers.set(String(m.id),{...m,id:String(m.id),order:Number(m.order)||0});if(typeof nextJoinOrder!=='undefined')nextJoinOrder=Math.max(nextJoinOrder,Number(m.order)||0)}
   }
   if(Array.isArray(d.bans)){bannedMembers.clear();d.bans.forEach(([k,v])=>bannedMembers.set(k,v));}
   updateParticipantCount();renderPeople?.();ensurePeerMesh();return;
 }
 if(d.type==='host-left'){
   if(Array.isArray(d.members)){roomMembers.clear();d.members.forEach(m=>{if(m?.id)roomMembers.set(String(m.id),{...m,id:String(m.id)});});}
   if(Array.isArray(d.bans)){bannedMembers.clear();d.bans.forEach(([k,v])=>bannedMembers.set(k,v));}
   handleHostLost('l’hôte a quitté',true);return;
 }
 if(d.type==='member-left'){if(d.member)roomMembers.delete(d.member);if(isHost){broadcastRoomState();}handleData(d,conn);updateParticipantCount();renderPeople?.();return;}
 // Direct mesh fan-out is used for participant events; avoid duplicate relays.
 if(d.type==='moderator-ban' && isHost){const info=d.member&&roomMembers.get(d.member);if(info){bannedMembers.set(info.id,{name:info.name,id:info.id});broadcastRoomState();const c=roomDataConnections.get(info.peerId);try{c?.send({type:'join-denied',message:tr('banDenied')})}catch(_){};setTimeout(()=>{try{c?.close()}catch(_){};const call=meshCalls.get(info.peerId);try{call?.close()}catch(_){};roomMembers.delete(info.id);broadcastRoomState();},150);return;}}
 if(d.type==='moderator-unban' && isHost){bannedMembers.delete(d.member);broadcastRoomState();return;}
 if(d.type==='tile-quality'&&d.target===localMemberId){const track=localStream?.getVideoTracks().find(t=>t!==placeholderVideoTrack);if(track)track.applyConstraints({height:{ideal:d.height},width:{ideal:Math.round(d.height*16/9)}}).catch(()=>{});return;}
 if(d.type==='moderator-mute'&&d.target&&d.target!==localMemberId)return;
 handleData(d,conn);
}
function attachRemote(call){
 if(!call)return; const pid=call.peer; meshCalls.set(pid,call);
 let tile=meshTiles.get(pid);
 if(!tile){tile=document.createElement('div');tile.className='tile remote-mesh-tile';tile.dataset.peer=pid;tile.innerHTML='<video autoplay playsinline></video><div class="avatar">?</div><div class="label"></div><div class="hand hidden">✋</div><span class="tile-status hidden" aria-label="Micro coupé" title="Micro coupé"><svg aria-hidden="true"><use href="#i-mic-off"/></svg></span><div class="tile-resize"><button type="button" aria-label="−">−</button><button type="button" aria-label="+">+</button><select aria-label="Qualité vidéo"><option value="160">160p</option><option value="240">240p</option><option value="360" selected>360p</option><option value="480">480p</option><option value="720">720p</option></select></div><div class="tile-reaction"></div>';
 const v=tile.querySelector('video');v.muted=false;const sizeKey='pliTileSize:'+pid, qKey='pliTileQuality:'+pid;tile.dataset.size=localStorage.getItem(sizeKey)||'1';tile.dataset.quality=localStorage.getItem(qKey)||'360';tile.querySelector('select').value=tile.dataset.quality;
 tile.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>setTileSize(tile,Math.max(0,Math.min(2,Number(tile.dataset.size||1)+(i?1:-1)))));
 tile.querySelector('select').onchange=e=>{tile.dataset.quality=e.target.value;localStorage.setItem(qKey,e.target.value);sendRoomPacketToAll({type:'tile-quality',target:pid,height:+e.target.value});};$('stage').insertBefore(tile,$('selfTile'));meshTiles.set(pid,tile);
 }
 const member=getMemberByPeer(pid);if(member)tile.querySelector('.label').textContent=member.name;
 if(isScreenSharing&&screenStream&&call.peerConnection){const outgoing=(typeof screenAudioMix!=='undefined'&&screenAudioMix&&screenAudioMix.track)||screenStream.getAudioTracks()[0];if(outgoing){const as=call.peerConnection.getSenders().find(x=>x.track?.kind==='audio');if(as&&as.track!==outgoing){screenAudioOriginals.push([as,as.track]);as.replaceTrack(outgoing).catch(()=>{})}}/* Caméra conservée : le partage part en second appel dédié (share-ui.js), tuile séparée chez l'autre. */if(window.__pliShareUi&&window.__pliShareUi.sendScreenTo)setTimeout(()=>window.__pliShareUi.sendScreenTo(pid),350);}
 call.on('stream',s=>{meshStreams.set(pid,s);const v=tile.querySelector('video');v.srcObject=s;Promise.resolve(v.play()).catch(()=>{if(!tile.querySelector('.unmute-btn')){const b=document.createElement('button');b.className='unmute-btn';b.textContent='🔊 Activer le son';b.onclick=ev=>{ev.stopPropagation();v.muted=false;Promise.resolve(v.play()).then(()=>b.remove()).catch(()=>{})};tile.append(b)}});tile.querySelector('.avatar').style.display='none';});
 call.on('close',()=>{if(call._ignoreClose)return; if(meshCalls.get(pid)!==call)return; meshCalls.delete(pid);meshStreams.delete(pid);tile.remove();meshTiles.delete(pid);});
 call.on('error',e=>console.warn('Media mesh',e));
}
function setTileSize(tile,n){tile.dataset.size=String(n);tile.style.setProperty('--tile-scale',[.72,1,1.28][n]);const id=tile.dataset.peer||'self';try{localStorage.setItem('pliTileSize:'+id,String(n))}catch(_){}}
function sendRoomPacketToAll(packet){sendRoomPacket(packet);}
const seenChatIds=new Set();const seenChatLegacy=new Map();
function chatMsgId(){try{return crypto.randomUUID()}catch(_){return Date.now().toString(36)+Math.random().toString(36).slice(2,12)}}
function sendChat(ev){ev.preventDefault();const input=$('chatInput'),text=input.value.trim();if(!text)return;if(typeof waitingForApproval!=='undefined'&&waitingForApproval){toast(appLang==='fr'?'En attente d’acceptation : message non envoyé.':'Waiting for approval: message not sent.');return}input.value='';const id=chatMsgId();seenChatIds.add(id);addChatMsg(myName,text,true);sendRoomPacketToAll({type:'chat',id,member:localMemberId,value:text,author:myName});}
function sendEmoji(e){showFloatingEmoji(e);sendRoomPacketToAll({type:'emoji',value:e,member:localMemberId});}
function toggleHand(){myHand=!myHand;$('btnHand').classList.toggle('active',myHand);$('selfHand').classList.toggle('hidden',!myHand);sendRoomPacketToAll({type:'hand',value:myHand,member:localMemberId,name:myName});renderPeople();}
function sendMicState(){sendRoomPacketToAll({type:'mic',value:isMicOn,member:localMemberId});}
function sendCamState(){sendRoomPacketToAll({type:'cam',value:isCamOn,member:localMemberId});}
function sendVq(){sendRoomPacketToAll({type:'vq',level:qc?.level,audio:qc?.level===0,member:localMemberId});}
function handleData(d,conn){
 if(d.type==='hello'){const m=roomMembers.get(d.member);if(m)remoteName=m.name;return;}
 if(d.type==='chat'){
  // Anti-doublon : le même message peut arriver par deux canaux
  // (reconnexion, ancien + nouveau canal vers la même personne).
  if(d.member&&d.member===localMemberId)return; // écho de soi-même
  if(d.id){if(seenChatIds.has(d.id))return;seenChatIds.add(d.id);if(seenChatIds.size>500)seenChatIds.delete(seenChatIds.values().next().value)}
  else{const fp=(d.author||'')+'|'+d.value,now=Date.now();if(now-(seenChatLegacy.get(fp)||0)<800)return;seenChatLegacy.set(fp,now)}
  addChatMsg(d.author||d.name||remoteName,d.value,false);return;}
 if(d.type==='emoji'){playUiSound('reaction',d.value);showFloatingEmoji(d.value);return;}
 if(d.type==='hand'){const m=roomMembers.get(d.member);if(m){m.hand=!!d.value;const tile=m.peerId&&typeof meshTiles!=='undefined'?meshTiles.get(m.peerId):null;const handEl=tile&&tile.querySelector('.hand');if(handEl)handEl.classList.toggle('hidden',!d.value);}playUiSound(d.value?'hand-up':'hand-down');renderPeople?.();if(d.value)addChatMsg(d.name||m?.name||remoteName,'✋',false);return;}
 if(d.type==='mic'||d.type==='cam'){const m=roomMembers.get(d.member);if(m)m[d.type]=!!d.value;renderPeople?.();return;}
 const fromHost=conn&&conn.peer==='pli-'+roomCode;
 if(d.type==='moderator-mute'&&fromHost&&(!d.target||d.target===localMemberId)){if(isMicOn)toggleMic();toast(tr('mutedToast'));return;}
 if(d.type==='moderator-remove'&&fromHost&&(!d.target||d.target===localMemberId)){toast(tr('removedToast'));setTimeout(hangup,450);return;}
 if(d.type==='join-denied'&&fromHost){toast(d.message||tr('banDenied'));setTimeout(hangup,500);}
}
function updateParticipantCount(){for(const [id,m] of roomMembers){if(bannedMembers.has(id))roomMembers.delete(id);}const el=$('participantCount');if(el)el.textContent=String(Math.max(1,roomMembers.size));if(typeof renderPeople==='function')renderPeople();}
const _sendRoomStateBan=sendRoomState;
const _hangupMesh=hangup;
hangup=function(){for(const c of meshCalls.values())try{c._ignoreClose=true;c.close()}catch(_){}meshCalls.clear();meshStreams.clear();meshTiles.forEach(t=>t.remove());meshTiles.clear();bannedMembers.clear();_hangupMesh();};
function banMember(id){if(!isHost)return;const m=roomMembers.get(id);if(!m||m.id===localMemberId)return;if(!window.confirm(`${tr('ban')} ${m.name||id} ?`))return;bannedMembers.set(m.id,{id:m.id,name:m.name});const pid=m.peerId;try{roomDataConnections.get(pid)?.send({type:'join-denied',message:tr('banDenied')})}catch(_){};roomMembers.delete(m.id);const tile=meshTiles.get(pid);if(tile){tile.remove();meshTiles.delete(pid)}meshStreams.delete(pid);try{const call=meshCalls.get(pid);if(call){call._ignoreClose=true;call.close()} }catch(_){};broadcastRoomState();updateParticipantCount();setTimeout(()=>{try{roomDataConnections.get(pid)?.close()}catch(_){};},150);}
function unbanMember(id){if(!isHost)return;bannedMembers.delete(id);broadcastRoomState();}
function moderate(action,target){if(!isHost){toast(tr('moderatorOnly'));return;}if(action==='ban'){banMember(target);return;}if(!target){toast(tr('selectParticipant'));return;}if(action==='mute')sendRoomPacketToAll({type:'moderator-mute',target});}
function renderPeople(){const members=[...roomMembers.values()].filter(m=>!bannedMembers.has(m.id));const row=m=>{const self=m.id===localMemberId;let controls='';if(isHost&&!self)controls=`<span class="participant-actions"><button class="participant-action" aria-label="${tr('mute')} ${escapeHtml(m.name||'')}" title="${tr('mute')}" onclick="moderate('mute','${escapeHtml(m.id)}')">🎙</button><button class="participant-action ban-action" aria-label="${tr('ban')} ${escapeHtml(m.name||'')}" title="${tr('ban')}" onclick="moderate('ban','${escapeHtml(m.id)}')">⛔</button></span>`;return `<li data-member="${escapeHtml(m.id)}"><span class="av">${escapeHtml((m.name||'?')[0])}</span><span class="nm">${escapeHtml(m.name||'?')}${self?' <i class="muted">('+tr('me')+')</i>':''}${m.isHost?' <i class="host-badge">'+tr('host')+'</i>':''}</span>${m.hand?'<span>✋</span>':''}<span class="st on"></span>${controls}</li>`};$('peopleList').innerHTML=members.map(row).join('')||`<li class="empty">${tr('waiting')}</li>`;}
function setMirror(enabled){try{localStorage.setItem('pliMirror',String(!!enabled))}catch(_){};const v=$('local');if(v)v.style.transform=(enabled&&document.pictureInPictureElement!==v&&!(v.dataset&&v.dataset.pliNoMirror==='1'))?'scaleX(-1)':'';}
function setVideoPreview(mode){try{localStorage.setItem('pliVideoPreview',mode)}catch(_){};const v=$('local');if(v)v.style.filter=mode==='blur'?'blur(3px)':'';}
// Device picker: unlock labels, mark active device, and replace the sender in every mesh peer.
async function openDeviceMenu(ev,kind){ev.preventDefault();ev.stopPropagation();closePopups();const box=$('deviceMenu');box.innerHTML=`<div class="device-head">${tr(kind==='audioinput'?'microphone':'camera')}</div>`;try{let devices=await navigator.mediaDevices.enumerateDevices();if(devices.some(d=>d.kind===kind&&!d.label)){const s=await navigator.mediaDevices.getUserMedia(kind==='audioinput'?{audio:true}:{video:true});s.getTracks().forEach(t=>t.stop());devices=await navigator.mediaDevices.enumerateDevices();}for(const [i,d] of devices.filter(x=>x.kind===kind).entries()){const b=document.createElement('button');b.textContent=d.label||`${tr('choose')} ${i+1}`;b.className=(localStream?.getTracks().some(t=>t.getSettings().deviceId===d.deviceId)?'active':'');b.onclick=async()=>{box.classList.add('hidden');await changeDevice(kind,d.deviceId)};box.append(b)}if(!box.querySelector('button'))box.append(Object.assign(document.createElement('p'),{textContent:tr('noDevices')}));}catch(e){box.append(Object.assign(document.createElement('p'),{textContent:e.message}))}box.classList.remove('hidden');const r=ev.currentTarget.getBoundingClientRect();box.style.left=Math.max(8,Math.min(innerWidth-Math.min(290,innerWidth-16),r.left))+'px';box.style.bottom=Math.max(8,Math.min(innerHeight-8,innerHeight-r.top+6))+'px';}
async function changeDevice(kind,id){if(kind==='videoinput'&&isScreenSharing){toast(appLang==='fr'?'Arrête le partage d’écran pour changer de caméra.':'Stop screen sharing to change camera.');return}let s;try{s=await navigator.mediaDevices.getUserMedia(kind==='audioinput'?{audio:{deviceId:{exact:id}}}:{video:{deviceId:{exact:id}}});const track=kind==='audioinput'?s.getAudioTracks()[0]:s.getVideoTracks()[0];if(!track)throw Error('No track');const senders=[];const collectSenders=pc=>{if(!pc)return;for(const t of pc.getTransceivers?.()||[]){const k=t.sender?.track?.kind||t.receiver?.track?.kind;if(k===track.kind&&t.sender&&!senders.includes(t.sender))senders.push(t.sender)}for(const x of pc.getSenders?.()||[])if(x.track?.kind===track.kind&&!senders.includes(x))senders.push(x)};for(const c of meshCalls.values())collectSenders(c.peerConnection);collectSenders(currentCall?.peerConnection);for(const sender of senders)await sender.replaceTrack(track);const old=kind==='audioinput'?localStream.getAudioTracks():localStream.getVideoTracks();old.forEach(t=>{if(t!==placeholderVideoTrack){localStream.removeTrack(t);t.stop()}});if(kind==='videoinput'&&placeholderVideoTrack){localStream.removeTrack(placeholderVideoTrack);placeholderVideoTrack.stop();placeholderVideoTrack=null;}localStream.addTrack(track);track.enabled=kind==='audioinput'?isMicOn:true;if(kind==='videoinput'){isCamOn=true;$('local').srcObject=localStream;$('local').style.display='block';$('selfAvatar').style.display='none';sendCamState()}else{sendMicState();if(typeof refreshScreenAudioMix==='function')refreshScreenAudioMix()}}catch(e){s?.getTracks().forEach(t=>t.stop());showMediaToast(mediaErrorMessage(e));}}
function closePopups(){['menu','emojiPanel','qualityPanel','deviceMenu'].forEach(id=>{const e=$(id);if(!e)return;e.classList.remove('show');if(id==='deviceMenu')e.classList.add('hidden');});}
function toggleMenu(){const e=$('menu'),was=e.classList.contains('show');closePopups();if(!was)e.classList.add('show');}
function toggleEmoji(){const e=$('emojiPanel'),was=e.classList.contains('show');closePopups();if(!was){e.classList.add('show');if(!e.dataset.filled){['👍','👎','😂','❤️','🎉','😮','😢','👏','🔥','🙏'].forEach(x=>{const b=document.createElement('button');b.textContent=x;b.onclick=()=>sendEmoji(x);e.append(b)});e.dataset.filled='1';}}}
function toggleQualityPanel(){const e=$('qualityPanel'),was=e.classList.contains('show');closePopups();if(!was)e.classList.add('show');}
document.addEventListener('click',e=>{if(!e.target.closest('#menu,#emojiPanel,#qualityPanel,#netBadge,#deviceMenu,.chevron,#btnMore,#btnReaction'))closePopups();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePopups()});

/* ---------------------------------------------------------------
   SECTION 3 — INVITATIONS, PANNEAUX, PARTAGE & TRANSFERTS
   --------------------------------------------------------------- */
const FILE_LIMIT = 200 * 1024 * 1024, FILE_CHUNK = 24 * 1024;
const $$ = selector => [...document.querySelectorAll(selector)];
const outgoingFiles = new Map(), incomingFiles = new Map(), completedTransfers = new Set();
const formatBytes = n => n < 1048576 ? `${Math.max(1,Math.round(n/1024))} Ko` : `${(n/1048576).toFixed(1)} Mo`;
function roomBaseCode(){return String(roomCode||'').split('-')[0]||$('code_out')?.textContent||'—'}
function refreshRoomInvite(){const c=$('roomCodeDisplay');if(c)c.textContent=roomBaseCode();const b=$('.invite-copy');if(b)b.textContent=appLang==='fr'?'Copier le lien':tr('inviteLink');}
async function passCopyRoomInvite(){const link=inviteLink();const done=()=>toast(appLang==='fr'?'Lien copié':'Link copied');try{if(navigator.clipboard?.writeText){navigator.clipboard.writeText(link).then(done,()=>inviteFallback(link));return}}catch(_){}inviteFallback(link)}
const _enterWithInvite=enterCall;
enterCall=function(){const r=_enterWithInvite.apply(this,arguments);setTimeout(refreshRoomInvite,0);return r};
const _startTimerInvite=startTimer;
startTimer=function(){_startTimerInvite();refreshRoomInvite();const timer=$('callTimer');if(timer){timer.title=tr('stats');timer.setAttribute('role','button');timer.setAttribute('tabindex','0');timer.setAttribute('aria-label',tr('stats'));timer.onclick=openStats;timer.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openStats()}}}};
function closeScreenMenu(){ $('screenMenu')?.classList.add('hidden'); }
function toggleScreen(ev){ev?.stopPropagation();const box=$('screenMenu');if(!box)return;const was=!box.classList.contains('hidden');closePopups();closeScreenMenu();if(!was){box.classList.remove('hidden');box.classList.add('show')}}
async function startScreenShare(){closeScreenMenu();if(!currentCall&&!meshCalls.size){toast(appLang==='fr'?'Attendez qu’un participant rejoigne.':'Wait for a participant to join.');return}try{screenStream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:15}});const vt=screenStream.getVideoTracks()[0];const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});for(const sender of senders)await sender.replaceTrack(vt);$('local').srcObject=screenStream;isScreenSharing=true;vt.onended=stopScreenShare}catch(e){if(e.name!=='AbortError')toast(e.message||'Partage d’écran impossible')}}
async function stopScreenShare(){if(!screenStream)return;const vt=localStream?.getVideoTracks()[0];const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});for(const sender of senders)try{await sender.replaceTrack(vt||null)}catch(_){}screenStream.getTracks().forEach(t=>t.stop());screenStream=null;isScreenSharing=false;if($('local'))$('local').srcObject=localStream}
const _stopScreenData=stopScreenShare;
stopScreenShare=async function(){if(!screenStream)return;const vt=localStream?.getVideoTracks()[0]||null;const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});for(const sender of senders)try{await sender.replaceTrack(vt)}catch(_){}screenStream.getTracks().forEach(t=>t.stop());screenStream=null;isScreenSharing=false;if($('local'))$('local').srcObject=localStream};
function toggleScreenShare(){return isScreenSharing?stopScreenShare():startScreenShare()}
function transferStatus(text,progress){const wrap=document.createElement('div');wrap.className='file-transfer';const label=document.createElement('span');label.textContent=text;const bar=document.createElement('progress');bar.max=100;bar.value=progress;wrap.append(label,bar);$('chatLog').append(wrap);$('chatLog').scrollTop=$('chatLog').scrollHeight;return{wrap,label,bar}}
function addReceivedFile(author,meta,blob){const row=document.createElement('div');row.className='msg file-msg';const who=document.createElement('b');who.textContent=`${author} : `;row.append(who);const name=document.createElement('span');name.textContent=`${meta.name} (${formatBytes(meta.size)})`;row.append(name);if((meta.mime||meta.type)?.startsWith('image/')){const img=document.createElement('img');img.className='chat-preview';img.alt=meta.name;img.src=URL.createObjectURL(blob);row.append(img)}else if((meta.mime||meta.type)?.startsWith('video/')){const v=document.createElement('video');v.className='chat-preview';v.controls=true;v.playsInline=true;v.src=URL.createObjectURL(blob);row.append(v)}const a=document.createElement('a');a.className='file-download';a.textContent=meta.isFolderZip?(appLang==='fr'?'Télécharger le dossier ZIP':'Download ZIP folder'):(appLang==='fr'?'Télécharger':'Download');a.href=URL.createObjectURL(blob);a.download=meta.name;a.rel='noopener';row.append(a);$('chatLog').append(row);$('chatLog').scrollTop=$('chatLog').scrollHeight}
function bytesToBase64(bytes){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,Math.min(i+0x8000,bytes.length)));return btoa(s)}
function base64ToBytes(s){const bin=atob(s),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out}
function waitForRoomSenders(){return allConnections()}
async function sendFileBlob(blob,name,type,isFolderZip=false){if(blob.size>FILE_LIMIT){toast(appLang==='fr'?'Fichier trop volumineux (limite : 200 Mo).':'File too large (200 MB limit).');return}const conns=waitForRoomSenders();if(!conns.length){toast(appLang==='fr'?'Aucun participant connecté pour recevoir le fichier.':'No connected participants to receive this file.');return}const id=(crypto.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now()),meta={type:'file-meta',id,name:String(name).slice(0,240),mime:type||'application/octet-stream',size:blob.size,chunks:Math.max(1,Math.ceil(blob.size/FILE_CHUNK)),isFolderZip,author:myName};const progress=transferStatus(`${meta.name} · 0%`,0);outgoingFiles.set(id,{meta,progress});addChatMsg(myName,`${appLang==='fr'?'Envoi du fichier':'Sending file'} : ${meta.name}`,true);sendRoomPacketToAll(meta);try{for(let i=0;i<meta.chunks;i++){const chunk=new Uint8Array(await blob.slice(i*FILE_CHUNK,(i+1)*FILE_CHUNK).arrayBuffer());sendRoomPacketToAll({type:'file-chunk',id,index:i,data:bytesToBase64(chunk)});const pct=Math.round((i+1)/meta.chunks*100);progress.bar.value=pct;progress.label.textContent=`${meta.name} · ${pct}%`;for(const c of conns){const dc=c._dc;if(dc&&dc.bufferedAmount>1024*1024)await new Promise(resolve=>{const poll=setInterval(()=>{if(dc.bufferedAmount<256*1024){clearInterval(poll);resolve()}},40)})}}progress.label.textContent=`${meta.name} · 100%`;outgoingFiles.delete(id)}catch(e){progress.label.textContent=`${meta.name} · ${appLang==='fr'?'échec':'failed'}`;toast(e.message||'Transfert interrompu');outgoingFiles.delete(id)}}
async function filesSelected(list){const files=[...list];if(!files.length)return;let total=files.reduce((n,f)=>n+f.size,0);if(total>FILE_LIMIT){toast(appLang==='fr'?'Sélection trop volumineuse (limite : 200 Mo).':'Selection too large (200 MB limit).');return}const folder=files.some(f=>f.webkitRelativePath);if(folder){try{const zip=await PliZip.zipStore(files.map(f=>({path:f.webkitRelativePath||f.name,blob:f})));await sendFileBlob(zip,`${files[0].webkitRelativePath.split('/')[0]||'dossier'}.zip`,'application/zip',true)}catch(e){toast((appLang==='fr'?'Compression impossible : ':'Compression failed: ')+e.message)}}else for(const f of files)await sendFileBlob(f,f.name,f.type,false)}
function entryFiles(entry,prefix=''){return new Promise((resolve,reject)=>{if(entry.isFile)entry.file(f=>{try{Object.defineProperty(f,'webkitRelativePath',{value:prefix+f.name,configurable:true})}catch(_){}resolve([f])},reject);else if(entry.isDirectory){const reader=entry.createReader(),all=[];const read=()=>reader.readEntries(async ents=>{if(!ents.length){try{resolve((await Promise.all(all)).flat())}catch(e){reject(e)};return}for(const x of ents)all.push(entryFiles(x,prefix+entry.name+'/'));read()},reject);read()}else resolve([])})}
async function handleChatDrop(e){e.preventDefault();$('chatPanel').classList.remove('drag-over');let files=[];const entries=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean);if(entries.length){try{files=(await Promise.all(entries.map(x=>entryFiles(x)))).flat()}catch(_){}}if(!files.length)files=[...e.dataTransfer.files];if(files.length)filesSelected(files)}
$('chatFiles').addEventListener('change',e=>{filesSelected(e.target.files);e.target.value=''});$('chatFolders').addEventListener('change',e=>{filesSelected(e.target.files);e.target.value=''});
$('chatPanel').addEventListener('dragover',e=>{e.preventDefault();$('chatPanel').classList.add('drag-over')});$('chatPanel').addEventListener('dragleave',e=>{if(!e.relatedTarget||!$('chatPanel').contains(e.relatedTarget))$('chatPanel').classList.remove('drag-over')});$('chatPanel').addEventListener('drop',handleChatDrop);
const _handleTransferRoomData=handleRoomData;
handleRoomData=function(d,conn){if(d?.type==='file-meta'){if(!Number.isFinite(d.size)||d.size<0||d.size>FILE_LIMIT||!Number.isInteger(d.chunks)||d.chunks>Math.ceil(FILE_LIMIT/FILE_CHUNK)){toast(appLang==='fr'?'Transfert refusé : fichier trop volumineux ou invalide.':'Transfer rejected: invalid or oversized file.');return}if(completedTransfers.has(d.id))return;if(!incomingFiles.has(d.id)){const ui=transferStatus(`${d.author||'Participant'} · ${d.name} · 0%`,0);incomingFiles.set(d.id,{meta:d,chunks:new Array(d.chunks),received:0,ui,bytes:0})}return}if(d?.type==='file-chunk'){const r=incomingFiles.get(d.id);if(!r||!Number.isInteger(d.index)||d.index<0||d.index>=r.meta.chunks||r.chunks[d.index])return;try{const bytes=base64ToBytes(d.data);r.chunks[d.index]=bytes;r.received++;r.bytes+=bytes.length;const pct=Math.min(100,Math.round(r.received/r.meta.chunks*100));r.ui.bar.value=pct;r.ui.label.textContent=`${r.meta.name} · ${pct}%`;if(r.received===r.meta.chunks){const blob=new Blob(r.chunks,{type:r.meta.mime||'application/octet-stream'});addReceivedFile(r.meta.author||'Participant',r.meta,blob);r.ui.wrap.remove();incomingFiles.delete(d.id);completedTransfers.add(d.id);if(completedTransfers.size>500)completedTransfers.delete(completedTransfers.values().next().value)}}catch(e){incomingFiles.delete(d.id);toast('Données de fichier invalides.')}return}return _handleTransferRoomData(d,conn)};
// Fermeture cohérente par clic extérieur et Échap pour menus, panneaux et modales.
function closeSurface(el){if(!el)return;if(el.classList.contains('modal'))el.classList.add('hidden');else if(el.id==='menu'||el.id==='emojiPanel'||el.id==='qualityPanel')el.classList.remove('show');else if(el.id==='deviceMenu')el.classList.add('hidden');else if(el.id==='screenMenu')el.classList.add('hidden');else el.classList.remove('open')}
document.addEventListener('click',e=>{if(e.target.classList.contains('modal'))closeSurface(e.target);if($('chatPanel').classList.contains('open')&&!e.target.closest('#chatPanel,#chatFloat'))closeSurface($('chatPanel'));if($('peoplePanel').classList.contains('open')&&!e.target.closest('#peoplePanel,#btnPeople'))closeSurface($('peoplePanel'));if($('menu').classList.contains('show')&&!e.target.closest('#menu,#btnMore'))closeSurface($('menu'));if(!$('screenMenu').classList.contains('hidden')&&!e.target.closest('#screenMenu,#btnScreen'))closeScreenMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelectorAll('.modal:not(.hidden),#chatPanel.open,#peoplePanel.open,#screenMenu:not(.hidden)').forEach(closeSurface);closePopups()}});
window.addEventListener('DOMContentLoaded',refreshRoomInvite);

const MEETING_EXTRA_I18N={fr:{menuFull:'Plein écran',menuShortcuts:'Raccourcis clavier',menuAudio:'Partager uniquement l’audio',menuBackground:'Arrière-plan : aucun / flou',copyLink:'Copier le lien',screenShare:'Partager l’écran',tabAudio:'Partager uniquement l’audio de l’onglet',useCamera:'Utiliser la caméra',fileTooLarge:'Fichier trop volumineux (limite : 200 Mo).',noReceiver:'Aucun participant connecté pour recevoir le fichier.'},en:{menuFull:'Fullscreen',menuShortcuts:'Keyboard shortcuts',menuAudio:'Share audio only',menuBackground:'Background: none / blur',copyLink:'Copy link',screenShare:'Share screen',tabAudio:'Share tab audio only',useCamera:'Use camera',fileTooLarge:'File too large (200 MB limit).',noReceiver:'No connected participants to receive this file.'}};Object.keys(MEETING_EXTRA_I18N).forEach(k=>Object.assign(LANGS[k],MEETING_EXTRA_I18N[k]));
const _translateMeeting=applyTranslations;applyTranslations=function(){_translateMeeting();const b=$('.invite-copy');if(b)b.textContent=tr('copyLink');const _sb=document.querySelector('#shareStartBtn');if(_sb)_sb.textContent=tr('screenShare');const opts=$$('#menu button');if(opts.length===4){opts[0].textContent=tr('menuFull');opts[1].textContent=tr('menuShortcuts');opts[2].textContent=tr('menuAudio');opts[3].textContent=tr('menuBackground');}};
shareAudioOnly=async function(){if(audioShareStream){const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='audio'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='audio'&&!senders.includes(s))senders.push(s)});for(const s of senders)try{await s.replaceTrack(originalAudioTrack)}catch(_){}audioShareStream.getTracks().forEach(t=>t.stop());audioShareStream=null;originalAudioTrack=null;toast('Partage audio arrêté');return}if(!navigator.mediaDevices?.getDisplayMedia){toast(tr('shareAudioUnsupported'));return}try{audioShareStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});const audio=audioShareStream.getAudioTracks()[0];if(!audio){audioShareStream.getTracks().forEach(t=>t.stop());audioShareStream=null;toast(tr('shareAudioUnsupported'));return}const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='audio'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='audio'&&!senders.includes(s))senders.push(s)});originalAudioTrack=senders[0]?.track||localStream?.getAudioTracks()[0]||null;for(const s of senders)await s.replaceTrack(audio);audioShareStream.getVideoTracks().forEach(t=>t.stop());audio.onended=()=>shareAudioOnly();toast('Partage audio activé')}catch(e){audioShareStream=null;toast(tr('shareAudioUnsupported'))}};
function addPopupCloseButtons(){[['menu','Fermer les options'],['screenMenu','Fermer le partage'],['qualityPanel','Fermer les statistiques réseau'],['emojiPanel','Fermer les réactions']].forEach(([id,label])=>{const e=$(id);if(!e||e.querySelector('.popup-close'))return;const b=document.createElement('button');b.type='button';b.className='popup-close';b.textContent='✕';b.setAttribute('aria-label',label);b.onclick=()=>closeSurface(e);e.prepend(b)});}
window.addEventListener('DOMContentLoaded',addPopupCloseButtons);
const _deviceMenuWithClose=openDeviceMenu;
openDeviceMenu=async function(ev,kind){await _deviceMenuWithClose(ev,kind);const box=$('deviceMenu');if(box&&!box.querySelector('.popup-close')){const b=document.createElement('button');b.type='button';b.className='popup-close';b.textContent='✕';b.setAttribute('aria-label',appLang==='fr'?'Fermer le sélecteur':'Close picker');b.onclick=()=>closeSurface(box);box.prepend(b)}};


/* ---------------------------------------------------------------
   SECTION 4 — SALLE D'ATTENTE / APPROBATION HÔTE
   --------------------------------------------------------------- */
const APPROVAL_KEY='pliRequireApproval';
let requireApproval=true;
try { const savedApproval=localStorage.getItem(APPROVAL_KEY); if(savedApproval!==null) requireApproval=savedApproval!=='false'; } catch(_){}
const approvalRegistry=new Map();
const pendingApprovals=approvalRegistry,approvalDecisions=approvalRegistry;
let waitingForApproval=false,approvalRefusedPending=false;
function serializePendingApprovals(){return [...pendingApprovals.values()].map(x=>({member:String(x.member||''),name:String(x.name||''),peerId:String(x.peerId||'')}));}
function canAcceptPeerCall(peerId){return !isHost || [...roomMembers.values()].some(m=>m.peerId===peerId&&m.id!==localMemberId);}
function ensureWaitingScreen(){let el=$('waitingApproval');if(!el){el=document.createElement('div');el.id='waitingApproval';el.className='approval-wait hidden';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.textContent=tr('approvalWaiting');document.body.append(el)}return el}
function setWaitingApproval(on){waitingForApproval=!!on;const el=ensureWaitingScreen();el.textContent=tr('approvalWaiting');el.classList.toggle('hidden',!on);if(on){$('remoteLabel').textContent=tr('approvalWaiting');$('remoteAvatar').style.display='flex';$('remoteAvatar').textContent='…'}}
function approvalTone(){try{playUiSound('approval')}catch(_){}}
function renderApprovalQueue(){let box=$('approvalQueue');if(!box){box=document.createElement('aside');box.id='approvalQueue';box.className='approval-queue';box.setAttribute('aria-live','polite');document.body.append(box)}box.replaceChildren();if(!isHost||!pendingApprovals.size){box.classList.add('hidden');return}box.classList.remove('hidden');const heading=document.createElement('strong');heading.textContent=tr('approvalTitle');box.append(heading);for(const item of pendingApprovals.values()){const row=document.createElement('div');row.className='approval-item';const label=document.createElement('span');label.textContent=item.name;const actions=document.createElement('span');for(const [key,action] of [['approveAccept',()=>approveJoin(item.member)],['approveReject',()=>rejectJoin(item.member)]]){const b=document.createElement('button');b.type='button';b.textContent=tr(key);b.onclick=action;actions.append(b)}row.append(label,actions);box.append(row)}}
function passAddPendingApproval(d,conn){const member=String(d.member||'');if(!member||member===localMemberId)return;if(roomMembers.has(member))return;if(bannedMembers.has(member)||bannedName(d.name)){try{conn.send({type:'join-refused',message:tr('banDenied')})}catch(_){};return}const prior=pendingApprovals.get(member);pendingApprovals.set(member,{member,name:String(d.name||'Anonyme').slice(0,80),peerId:conn.peer,conn});if(!prior)approvalTone();if(!requireApproval){approveJoin(member);return}renderApprovalQueue();}
function passApproveJoin(member){if(!isHost)return;const item=pendingApprovals.get(String(member));if(!item)return;pendingApprovals.delete(String(member));const rec={id:item.member,peerId:item.peerId,name:item.name,isHost:false,order:++nextJoinOrder};roomMembers.set(rec.id,rec);try{item.conn.send({type:'join-approved',member:rec.id,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){};renderApprovalQueue();broadcastRoomState();updateParticipantCount();}
function passRejectJoin(member){if(!isHost)return;const item=pendingApprovals.get(String(member));if(!item)return;pendingApprovals.delete(String(member));try{item.conn.send({type:'join-refused',message:tr('approvalRefused')})}catch(_){};renderApprovalQueue();setTimeout(()=>{try{item.conn.close()}catch(_){}},250)}
function receiveJoinApproved(d,conn){if(approvalRequestSettled&&currentCall&&!waitingForApproval)return;approvalRequestSettled=true;waitingForApproval=false;setWaitingApproval(false);registerLocalMember();const me=roomMembers.get(localMemberId);if(me){me.peerId=peer?.id;me.order=Number(d.order)||me.order}if(conn?.open){conn.send({type:'hello',value:myName,member:localMemberId,order:me?.order,isHost:false});conn.send({type:'mic',value:isMicOn,member:localMemberId});conn.send({type:'cam',value:isCamOn,member:localMemberId})}const hostId='pli-'+roomCode;clearTimeout(joinTimer);const call=peer?.call(hostId,localStream);if(call){currentCall=call;attachRemote(call)};toast(tr('approvalAccepted'));}
const _connectApproval=connectToHost;
connectToHost=function(hostId){clearTimeout(joinTimer);waitingForApproval=true;setWaitingApproval(true);const conn=peer.connect(hostId,{reliable:true});setupData(conn);joinTimer=setTimeout(()=>{if(waitingForApproval&&!intentionalHangup){$('remoteLabel').textContent=tr('approvalTimeout')}},20000)};
const _setupApprovalData=setupData;
setupData=function(conn){if(!conn)return;dataConn=conn;if(conn.peer)roomDataConnections.set(conn.peer,conn);conn.on('open',()=>{if(!isHost&&conn.peer==='pli-'+roomCode){conn.send({type:'join-request',member:localMemberId,name:myName});return}const known=[...roomMembers.values()].some(m=>m.peerId===conn.peer&&m.id!==localMemberId);if(isHost&&!known)return;const me=roomMembers.get(localMemberId);if(me){me.peerId=peer?.id||me.peerId;me.isHost=isHost}try{conn.send({type:conn._meshDirect?'direct-hello':'hello',member:localMemberId,value:myName,order:me?.order||0,isHost})}catch(_){};if(isHost)sendRoomState(conn);try{conn.send({type:'mic',value:isMicOn,member:localMemberId});conn.send({type:'cam',value:isCamOn,member:localMemberId})}catch(_){};ensurePeerMesh()});conn.on('data',d=>handleRoomData(d,conn));conn.on('close',()=>{if(dataConn===conn)dataConn=allConnections()[0]||null;if(conn.peer)roomDataConnections.delete(conn.peer);if(isHost&&conn.peer){/* canal fermé : grâce de présence, pas de retrait immédiat */}else if(!isHost&&conn.peer==='pli-'+roomCode&&!intentionalHangup&&!approvalRefusedPending&&!waitingForApproval){/* grâce présence : migration seulement si le signal ne revient pas */}});};
const _handleApprovalData=handleRoomData;
handleRoomData=function(d,conn){if(isHost&&conn?.peer&&!roomMembers.has(String(d?.member||''))&&d?.type!=='join-request'&&d?.type!=='join-approved'){return}if(d?.type==='join-request'&&isHost){addPendingApproval(d,conn);return}if(d?.type==='join-approved'&&!isHost){receiveJoinApproved(d,conn);return}if(d?.type==='join-refused'&&!isHost){approvalRefusedPending=true;setWaitingApproval(false);toast(d.message||tr('approvalRefused'));setTimeout(()=>hangup(),700);return}if(d?.type==='host-left'&&waitingForApproval){clearTimeout(joinTimer);setTimeout(()=>{if(waitingForApproval&&!intentionalHangup&&peer&&!peer.destroyed)connectToHost('pli-'+roomCode)},900);return}return _handleApprovalData(d,conn)};
const _startPeerApproval=startPeer;startPeer=function(){return _startPeerApproval.apply(this,arguments)};
const _hangupApproval=hangup;hangup=function(){pendingApprovals.clear();renderApprovalQueue();setWaitingApproval(false);approvalRefusedPending=false;stopBackgroundEffect?.();_hangupApproval()};
const _settingsApproval=renderSettings;renderSettings=function(){_settingsApproval();if(activeSettingsTab==='general'&&isHost){const c=$('settingsContent'),label=document.createElement('label');label.className='approval-setting';const input=document.createElement('input');input.type='checkbox';input.checked=requireApproval;input.id='prefApproval';const text=document.createElement('span');text.textContent=tr('approvalSetting');label.append(input,text);c.append(label);input.onchange=()=>{requireApproval=input.checked;try{localStorage.setItem(APPROVAL_KEY,String(requireApproval))}catch(_){};if(!requireApproval)for(const id of [...pendingApprovals.keys()])approveJoin(id)}}};
window.addEventListener('DOMContentLoaded',()=>{ensureWaitingScreen();renderApprovalQueue()});

/* Sons : aucun verrou/cooldown; chaque appel crée des oscillateurs indépendants. */
const _playApprovalSound=playUiSound;playUiSound=function(kind,detail){if(kind==='approval'){const old=uiSoundsEnabled;_playApprovalSound('join-request');return}return _playApprovalSound(kind,detail)};

/* ZIP entrant : conserver le ZIP original, puis proposer fichiers individuels et archive extraite. */
const _addReceivedZipUI=addReceivedFile;
addReceivedFile=function(author,meta,blob){_addReceivedZipUI(author,meta,blob);if(!/\.zip$/i.test(meta.name||'')&&meta.mime!=='application/zip')return;const row=$('chatLog').lastElementChild;if(!row)return;const section=document.createElement('section');section.className='zip-extracted';const title=document.createElement('strong');title.textContent=tr('zipUnpacking');section.append(title);row.append(section);PliZip.readZip(blob,{maxFiles:300,maxTotalSize:150*1024*1024,maxFileSize:75*1024*1024,maxRatio:150}).then(async files=>{title.textContent=`${tr('zipFiles')}: ${files.length}`;const downloads=document.createElement('div');downloads.className='zip-downloads';for(const file of files){const a=document.createElement('a');const content=new Blob([file.bytes],{type:'application/octet-stream'});a.href=URL.createObjectURL(content);a.download=file.name;a.textContent=`${file.name} (${formatBytes(file.size)})`;a.rel='noopener';downloads.append(a)}if(files.length){const all=document.createElement('button');all.type='button';all.textContent=tr('zipDownloadAll');all.onclick=async()=>{try{const archive=await PliZip.zipStore(files.map(f=>({path:f.name,blob:new Blob([f.bytes])})));const a=document.createElement('a');a.href=URL.createObjectURL(archive);a.download=(meta.name||'archive.zip').replace(/\.zip$/i,'')+'-extrait.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}catch(e){toast(e.message)}};section.append(downloads,all)}else if(!files.length)title.textContent=tr('zipEmpty')}).catch(e=>{title.textContent=`${tr('zipFailed')}: ${e.message}`})};

/* Background segmentation: load MediaPipe on demand; blur/gradient fallback remains explicit. */
let segmentationInstance=null,segmentationScriptPromise=null,processedVideoTrack=null,originalVideoTrack=null,backgroundCanvas=null,backgroundStream=null,backgroundFrame=0;
function loadSegmentation(){if(segmentationScriptPromise)return segmentationScriptPromise;segmentationScriptPromise=new Promise((resolve,reject)=>{if(window.SelfieSegmentation){resolve();return}const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/selfie_segmentation.js';s.async=true;s.onload=()=>window.SelfieSegmentation?resolve():reject(Error('MediaPipe absent'));s.onerror=()=>reject(Error('CDN MediaPipe indisponible'));document.head.append(s)});return segmentationScriptPromise}
async function setBackgroundEffect(mode){if(mode==='none'){await stopBackgroundEffect();setVideoPreview('none');return}if(mode==='blur'){await stopBackgroundEffect();setVideoPreview('blur');return}if(mode==='gradient'){await stopBackgroundEffect();setVideoPreview('gradient');return}if(mode!=='cutout')return;try{await loadSegmentation();const inputTrack=localStream?.getVideoTracks().find(t=>!t._pliPlaceholder);if(!inputTrack)throw Error('Caméra indisponible');originalVideoTrack=inputTrack;const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=new MediaStream([inputTrack]);await video.play();backgroundCanvas=document.createElement('canvas');backgroundCanvas.width=inputTrack.getSettings().width||640;backgroundCanvas.height=inputTrack.getSettings().height||480;const ctx=backgroundCanvas.getContext('2d');segmentationInstance=new SelfieSegmentation({locateFile:f=>`https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/${f}`});segmentationInstance.setOptions({modelSelection:1});segmentationInstance.onResults(results=>{ctx.clearRect(0,0,backgroundCanvas.width,backgroundCanvas.height);const person=document.createElement('canvas');person.width=backgroundCanvas.width;person.height=backgroundCanvas.height;const pc=person.getContext('2d');pc.drawImage(results.image,0,0,person.width,person.height);pc.globalCompositeOperation='destination-in';pc.drawImage(results.segmentationMask,0,0,person.width,person.height);ctx.fillStyle='#193945';ctx.fillRect(0,0,backgroundCanvas.width,backgroundCanvas.height);ctx.globalAlpha=.35;ctx.fillStyle='#d19a65';ctx.fillRect(0,0,backgroundCanvas.width,backgroundCanvas.height);ctx.globalAlpha=1;ctx.drawImage(person,0,0)});const pump=async()=>{if(!segmentationInstance||!video.isConnected&&intentionalHangup)return;try{await segmentationInstance.send({image:video})}catch(_){};backgroundFrame=requestAnimationFrame(pump)};await segmentationInstance.send({image:video});pump();backgroundStream=backgroundCanvas.captureStream(24);processedVideoTrack=backgroundStream.getVideoTracks()[0];localStream.removeTrack(inputTrack);localStream.addTrack(processedVideoTrack);await replaceAllVideoSenders(processedVideoTrack);$('local').srcObject=backgroundStream;setVideoPreview('none');try{localStorage.setItem('pliVideoPreview','cutout')}catch(_){} }catch(e){await stopBackgroundEffect();setVideoPreview('blur');toast(`${tr('backgroundFallback')}: ${e.message}`)}}
async function replaceAllVideoSendersLegacy(track){const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});for(const s of senders)try{await s.replaceTrack(track)}catch(_){} }
async function stopBackgroundEffect(){if(backgroundFrame)cancelAnimationFrame(backgroundFrame);backgroundFrame=0;try{await segmentationInstance?.close()}catch(_){}segmentationInstance=null;if(processedVideoTrack){const senders=[];for(const c of meshCalls.values())c.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});currentCall?.peerConnection?.getSenders().forEach(s=>{if(s.track?.kind==='video'&&!senders.includes(s))senders.push(s)});for(const s of senders)try{await s.replaceTrack(originalVideoTrack)}catch(_){};localStream?.removeTrack(processedVideoTrack);processedVideoTrack.stop();backgroundStream?.getTracks().forEach(t=>t.stop());if(originalVideoTrack&&localStream&&!localStream.getTracks().includes(originalVideoTrack))localStream.addTrack(originalVideoTrack);if($('local'))$('local').srcObject=localStream}processedVideoTrack=null;originalVideoTrack=null;backgroundStream=null;backgroundCanvas=null}
const _renderVideoBackground=renderSettings;renderSettings=function(){_renderVideoBackground();if(activeSettingsTab==='video'){const select=$('prefBackground');if(select){const cut=document.createElement('option');cut.value='cutout';cut.textContent=tr('backgroundCutout');const grad=document.createElement('option');grad.value='gradient';grad.textContent=tr('backgroundGradient');select.append(cut,grad);select.value=localStorage.getItem('pliVideoPreview')||'none';select.onchange=()=>setBackgroundEffect(select.value)}}};
setVideoPreview=function(mode){try{localStorage.setItem('pliVideoPreview',mode)}catch(_){};const v=$('local');if(!v)return;v.style.filter=mode==='blur'?'blur(3px)':'';v.style.background=mode==='gradient'?'linear-gradient(135deg,#123743,#d19a65,#27305c)':''};

/* Réactions/main sans limitation: son à chaque clic, état microphone selon chaque tuile. */
const _sendEmojiBurst=sendEmoji;sendEmoji=function(e){_sendEmojiBurst(e)};
const _micTileData=handleRoomData;handleRoomData=function(d,conn){const out=_micTileData(d,conn);if(d?.type==='mic'){const m=roomMembers.get(String(d.member||''));if(m){m.mic=!!d.value;const tile=meshTiles.get(m.peerId),status=tile?.querySelector('.tile-status');status?.classList.toggle('hidden',!!d.value)}}return out};

const APPROVAL_ZIP_I18N={
 fr:{approvalTitle:'Demandes d’accès',approvalSetting:'Demander l’approbation de l’hôte avant l’entrée (activé par défaut)',approvalWaiting:'En attente d’acceptation par l’hôte…',approvalAccepted:'Votre accès a été accepté.',approvalRefused:'Votre demande d’accès a été refusée. Vous retournez à l’accueil.',approvalTimeout:'Toujours en attente de l’hôte…',approveAccept:'Accepter',approveReject:'Refuser',zipUnpacking:'Lecture du ZIP…',zipFiles:'Fichiers extraits',zipDownloadAll:'Tout télécharger en ZIP',zipEmpty:'Archive vide',zipFailed:'Extraction impossible',backgroundCutout:'Détourage (MediaPipe)',backgroundGradient:'Dégradé',backgroundFallback:'Repli vers le flou'},
 en:{approvalTitle:'Join requests',approvalSetting:'Require host approval before joining (enabled by default)',approvalWaiting:'Waiting for host approval…',approvalAccepted:'Your access was approved.',approvalRefused:'Your join request was declined. Returning to the home screen.',approvalTimeout:'Still waiting for the host…',approveAccept:'Accept',approveReject:'Decline',zipUnpacking:'Reading ZIP…',zipFiles:'Extracted files',zipDownloadAll:'Download all as ZIP',zipEmpty:'Archive is empty',zipFailed:'Extraction failed',backgroundCutout:'Person cutout (MediaPipe)',backgroundGradient:'Gradient',backgroundFallback:'Falling back to blur'},
 es:{approvalTitle:'Solicitudes de acceso',approvalSetting:'Solicitar aprobación del anfitrión (activado por defecto)',approvalWaiting:'Esperando la aprobación del anfitrión…',approvalAccepted:'El acceso ha sido aprobado.',approvalRefused:'Se rechazó tu solicitud. Volviendo al inicio.',approvalTimeout:'Esperando al anfitrión…',approveAccept:'Aceptar',approveReject:'Rechazar',zipUnpacking:'Leyendo ZIP…',zipFiles:'Archivos extraídos',zipDownloadAll:'Descargar todo en ZIP',zipEmpty:'Archivo vacío',zipFailed:'No se pudo extraer',backgroundCutout:'Recorte (MediaPipe)',backgroundGradient:'Degradado',backgroundFallback:'Se usará desenfoque'},
 de:{approvalTitle:'Beitrittsanfragen',approvalSetting:'Beitritt nur mit Hostfreigabe (standardmäßig aktiviert)',approvalWaiting:'Warten auf Freigabe durch den Host…',approvalAccepted:'Der Beitritt wurde genehmigt.',approvalRefused:'Die Anfrage wurde abgelehnt. Zurück zur Startseite.',approvalTimeout:'Warten auf den Host…',approveAccept:'Annehmen',approveReject:'Ablehnen',zipUnpacking:'ZIP wird gelesen…',zipFiles:'Entpackte Dateien',zipDownloadAll:'Alles als ZIP herunterladen',zipEmpty:'Archiv ist leer',zipFailed:'Entpacken fehlgeschlagen',backgroundCutout:'Person freistellen (MediaPipe)',backgroundGradient:'Verlauf',backgroundFallback:'Wechsel zu Weichzeichnung'},
 it:{approvalTitle:'Richieste di accesso',approvalSetting:'Richiedi approvazione host (attiva per impostazione predefinita)',approvalWaiting:'In attesa dell’approvazione dell’host…',approvalAccepted:'Accesso approvato.',approvalRefused:'Richiesta rifiutata. Ritorno alla schermata iniziale.',approvalTimeout:'In attesa dell’host…',approveAccept:'Accetta',approveReject:'Rifiuta',zipUnpacking:'Lettura ZIP…',zipFiles:'File estratti',zipDownloadAll:'Scarica tutto come ZIP',zipEmpty:'Archivio vuoto',zipFailed:'Estrazione non riuscita',backgroundCutout:'Ritaglio persona (MediaPipe)',backgroundGradient:'Sfumatura',backgroundFallback:'Passaggio alla sfocatura'},
 pt:{approvalTitle:'Pedidos de acesso',approvalSetting:'Exigir aprovação do anfitrião (ativada por predefinição)',approvalWaiting:'À espera da aprovação do anfitrião…',approvalAccepted:'A entrada foi aprovada.',approvalRefused:'O pedido foi recusado. A regressar ao início.',approvalTimeout:'À espera do anfitrião…',approveAccept:'Aceitar',approveReject:'Recusar',zipUnpacking:'A ler ZIP…',zipFiles:'Ficheiros extraídos',zipDownloadAll:'Transferir tudo em ZIP',zipEmpty:'Arquivo vazio',zipFailed:'Falha ao extrair',backgroundCutout:'Recorte (MediaPipe)',backgroundGradient:'Gradiente',backgroundFallback:'A usar desfoque'},
 nl:{approvalTitle:'Toegangsverzoeken',approvalSetting:'Goedkeuring van host vereisen (standaard ingeschakeld)',approvalWaiting:'Wachten op goedkeuring van de host…',approvalAccepted:'Toegang goedgekeurd.',approvalRefused:'Verzoek afgewezen. Terug naar start.',approvalTimeout:'Wachten op de host…',approveAccept:'Accepteren',approveReject:'Weigeren',zipUnpacking:'ZIP lezen…',zipFiles:'Uitgepakte bestanden',zipDownloadAll:'Alles als ZIP downloaden',zipEmpty:'Archief is leeg',zipFailed:'Uitpakken mislukt',backgroundCutout:'Persoon uitsnijden (MediaPipe)',backgroundGradient:'Kleurverloop',backgroundFallback:'Terugvallen op vervaging'},
 ar:{approvalTitle:'طلبات الانضمام',approvalSetting:'اشتراط موافقة المضيف قبل الانضمام (مفعّل افتراضيًا)',approvalWaiting:'بانتظار موافقة المضيف…',approvalAccepted:'تمت الموافقة على دخولك.',approvalRefused:'تم رفض طلبك. جارٍ الرجوع إلى الصفحة الرئيسية.',approvalTimeout:'بانتظار المضيف…',approveAccept:'قبول',approveReject:'رفض',zipUnpacking:'جارٍ قراءة ZIP…',zipFiles:'الملفات المستخرجة',zipDownloadAll:'تنزيل الكل كملف ZIP',zipEmpty:'الأرشيف فارغ',zipFailed:'تعذر الاستخراج',backgroundCutout:'عزل الشخص (MediaPipe)',backgroundGradient:'تدرّج',backgroundFallback:'سيتم استخدام التمويه'}
};Object.keys(APPROVAL_ZIP_I18N).forEach(k=>Object.assign(LANGS[k],APPROVAL_ZIP_I18N[k]));

/* Blur/gradient processing on a canvas capture track, so selected effects are sent too. */
let canvasEffectVideo=null,canvasEffectCtx=null,canvasEffectMode='none';
async function startCanvasEffect(mode){await stopBackgroundEffect();const input=localStream?.getVideoTracks().find(t=>!t._pliPlaceholder);if(!input)throw Error('Caméra indisponible');originalVideoTrack=input;canvasEffectMode=mode;canvasEffectVideo=document.createElement('video');canvasEffectVideo.muted=true;canvasEffectVideo.playsInline=true;canvasEffectVideo.srcObject=new MediaStream([input]);await canvasEffectVideo.play();backgroundCanvas=document.createElement('canvas');const settings=input.getSettings();backgroundCanvas.width=settings.width||640;backgroundCanvas.height=settings.height||480;canvasEffectCtx=backgroundCanvas.getContext('2d');const draw=()=>{if(!canvasEffectVideo||intentionalHangup)return;const c=canvasEffectCtx,w=backgroundCanvas.width,h=backgroundCanvas.height;c.save();if(mode==='blur'){c.filter='blur(16px)';c.drawImage(canvasEffectVideo,-12,-12,w+24,h+24);c.filter='none';c.drawImage(canvasEffectVideo,w*.10,h*.08,w*.8,h*.84)}else{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#123743');g.addColorStop(.5,'#d19a65');g.addColorStop(1,'#27305c');c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=.35;c.filter='blur(24px)';c.drawImage(canvasEffectVideo,-18,-18,w+36,h+36);c.restore();backgroundFrame=requestAnimationFrame(draw);return}c.restore();backgroundFrame=requestAnimationFrame(draw)};draw();backgroundStream=backgroundCanvas.captureStream(24);processedVideoTrack=backgroundStream.getVideoTracks()[0];localStream.removeTrack(input);localStream.addTrack(processedVideoTrack);await replaceAllVideoSenders(processedVideoTrack);$('local').srcObject=backgroundStream;try{localStorage.setItem('pliVideoPreview',mode)}catch(_){} }
const _stopBackgroundCanvas=stopBackgroundEffect;stopBackgroundEffect=async function(){await _stopBackgroundCanvas();canvasEffectVideo=null;canvasEffectCtx=null;canvasEffectMode='none'};
const _setBackgroundCutout=setBackgroundEffect;
setBackgroundEffect=async function(mode){if(mode==='none'){await stopBackgroundEffect();setVideoPreview('none');return}if(mode==='blur'||mode==='gradient'){try{await startCanvasEffect(mode);$('local').style.filter='';$('local').style.background=''}catch(e){await stopBackgroundEffect();setVideoPreview(mode);toast(`${tr('backgroundFallback')}: ${e.message}`)}return}if(mode==='cutout'){try{await loadSegmentation();/* Run the segmentation processor once to initialise the library, then use the person mask compositing pipeline. */return await _setBackgroundCutout(mode)}catch(e){setVideoPreview('blur');toast(`${tr('backgroundFallback')}: ${e.message}`)}}};


/* ---------------------------------------------------------------
   SECTION 5 — PARTAGE D'ÉCRAN AVEC AUDIO
   --------------------------------------------------------------- */
const SCREEN_AUDIO_I18N={
 fr:{screenWithAudio:'Écran avec son',screenWithoutAudio:'Écran sans son',tabAudio:'Partager uniquement l’audio de l’onglet',useCamera:'Utiliser la caméra',screenAudioMissing:'Le navigateur n’a fourni aucune piste audio pour le partage. Choisissez « Écran sans son » ou une source compatible.'},
 en:{screenWithAudio:'Screen with audio',screenWithoutAudio:'Screen without audio',tabAudio:'Share tab audio only',useCamera:'Use camera',screenAudioMissing:'The browser did not provide an audio track. Choose “Screen without audio” or a compatible source.'},
 es:{screenWithAudio:'Pantalla con audio',screenWithoutAudio:'Pantalla sin audio',tabAudio:'Compartir solo el audio de la pestaña',useCamera:'Usar la cámara',screenAudioMissing:'El navegador no proporcionó una pista de audio. Elige «Pantalla sin audio» o una fuente compatible.'},
 de:{screenWithAudio:'Bildschirm mit Ton',screenWithoutAudio:'Bildschirm ohne Ton',tabAudio:'Nur Tab-Audio teilen',useCamera:'Kamera verwenden',screenAudioMissing:'Der Browser hat keine Audiospur bereitgestellt. Wähle „Bildschirm ohne Ton“ oder eine kompatible Quelle.'},
 it:{screenWithAudio:'Schermo con audio',screenWithoutAudio:'Schermo senza audio',tabAudio:'Condividi solo l’audio della scheda',useCamera:'Usa la fotocamera',screenAudioMissing:'Il browser non ha fornito una traccia audio. Scegli «Schermo senza audio» o una sorgente compatibile.'},
 pt:{screenWithAudio:'Ecrã com áudio',screenWithoutAudio:'Ecrã sem áudio',tabAudio:'Partilhar só o áudio do separador',useCamera:'Usar a câmara',screenAudioMissing:'O navegador não forneceu uma faixa de áudio. Escolha «Ecrã sem áudio» ou uma origem compatível.'},
 nl:{screenWithAudio:'Scherm met geluid',screenWithoutAudio:'Scherm zonder geluid',tabAudio:'Alleen tabbladgeluid delen',useCamera:'Camera gebruiken',screenAudioMissing:'De browser heeft geen audiotrack geleverd. Kies ‘Scherm zonder geluid’ of een compatibele bron.'},
 ar:{screenWithAudio:'مشاركة الشاشة مع الصوت',screenWithoutAudio:'مشاركة الشاشة بدون صوت',tabAudio:'مشاركة صوت علامة التبويب فقط',useCamera:'استخدام الكاميرا',screenAudioMissing:'لم يوفّر المتصفح مسارًا صوتيًا. اختر «مشاركة الشاشة بدون صوت» أو مصدرًا متوافقًا.'}
};Object.keys(SCREEN_AUDIO_I18N).forEach(k=>Object.assign(LANGS[k],SCREEN_AUDIO_I18N[k]));
let screenAudioOriginals=[];
let screenAudioMix=null;
// Mixage micro + son partagé : les autres doivent entendre la voix
// ET le son de l'écran. Remplacer la piste micro par le son partagé
// coupait le micro pendant tout le partage (bug signalé par Samy).
function stopScreenAudioMix(){
 if(!screenAudioMix)return;
 const mix=screenAudioMix;screenAudioMix=null;
 try{mix.micSource&&mix.micSource.disconnect()}catch(_){}
 try{mix.screenSource&&mix.screenSource.disconnect()}catch(_){}
 try{mix.track&&mix.track.stop()}catch(_){}
 try{mix.ctx&&mix.ctx.close()}catch(_){}
}
function refreshScreenAudioMix(){
 const mix=screenAudioMix;if(!mix||!mix.ctx)return;
 const mic=(typeof realAudioTrack==='function')?realAudioTrack():null;
 const liveMic=mic&&mic.readyState==='live'&&mic.enabled&&!mic._pliPlaceholder?mic:null;
 if(mix.micTrack===liveMic)return;
 try{mix.micSource&&mix.micSource.disconnect()}catch(_){}
 mix.micSource=null;mix.micTrack=liveMic;
 if(liveMic){
  try{
   mix.micSource=mix.ctx.createMediaStreamSource(new MediaStream([liveMic]));
   mix.micSource.connect(mix.micGain);
  }catch(_){mix.micSource=null;mix.micTrack=null}
 }
}
window.__pliRefreshScreenAudioMix=refreshScreenAudioMix;
function makeScreenAudioMix(screenAudio){
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC||!screenAudio)return null;
 try{
  const ctx=new AC();
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const destination=ctx.createMediaStreamDestination();
  const screenSource=ctx.createMediaStreamSource(new MediaStream([screenAudio]));
  const screenGain=ctx.createGain();screenGain.gain.value=0.85;
  screenSource.connect(screenGain);screenGain.connect(destination);
  const micGain=ctx.createGain();micGain.gain.value=1;micGain.connect(destination);
  const track=destination.stream.getAudioTracks()[0];
  if(!track){ctx.close().catch(()=>{});return null}
  screenAudioMix={ctx,destination,screenSource,screenGain,micGain,micSource:null,micTrack:null,track};
  refreshScreenAudioMix();
  return track;
 }catch(_){screenAudioMix=null;return null}
}
function screenMediaSenders(kind){const senders=[];const collect=pc=>{if(!pc)return;for(const t of pc.getTransceivers?.()||[]){const k=t.sender?.track?.kind||t.receiver?.track?.kind;if(k===kind&&t.sender&&!senders.includes(t.sender))senders.push(t.sender)}for(const x of pc.getSenders?.()||[])if(x.track?.kind===kind&&!senders.includes(x))senders.push(x)};for(const c of meshCalls.values())collect(c.peerConnection);collect(currentCall?.peerConnection);return senders}
const _translateScreenAudio=applyTranslations;
applyTranslations=function(){_translateScreenAudio();const _sb=document.querySelector('#shareStartBtn');if(_sb)_sb.textContent=tr('screenShare')};
async function startScreenShare(withAudio=false){
 closeScreenMenu();
 if(isScreenSharing&&screenStream)await stopScreenShare();
 if(!currentCall&&!meshCalls.size){toast(tr('waiting'));return}
 if(!navigator.mediaDevices?.getDisplayMedia){toast(tr('screenAudioMissing'));return}
 let stream=null;
 try{
  stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:15},audio:!!withAudio});
  const vt=stream.getVideoTracks()[0];
  if(!vt)throw new Error(tr('screenAudioMissing'));
  const audio=stream.getAudioTracks()[0]||null;
  // Navigateur/source sans son : partager l'écran quand même,
  // prévenir clairement, micro intact.
  if(withAudio&&!audio)toast(tr('screenAudioMissing'));
  // Keep the exact outgoing track per peer so every connection is restored correctly.
  screenAudioOriginals=[];
  if(audio){
   const mixed=makeScreenAudioMix(audio);
   const outgoing=mixed||audio;
   if(!mixed)toast(appLang==='fr'?'Son partagé envoyé, mais ce navigateur ne permet pas de le mélanger au micro.':'Shared audio sent, but this browser cannot mix it with the microphone.');
   for(const sender of screenMediaSenders('audio')){screenAudioOriginals.push([sender,sender.track]);await sender.replaceTrack(outgoing)}
  }
  screenStream=stream;$('local').srcObject=localStream;isScreenSharing=true;showSelfScreenPreview(stream);
  // Second appel média dédié au partage : la caméra continue d'être
  // envoyée en même temps, l'autre voit personne + partage, deux tuiles.
  if(window.__pliShareUi&&window.__pliShareUi.sendScreenToAll)window.__pliShareUi.sendScreenToAll();
  else for(const sender of screenMediaSenders('video'))await sender.replaceTrack(vt);
  vt.onended=()=>stopScreenShare();
  if(audio)audio.onended=()=>stopScreenShare();
 }catch(e){if(stream)stream.getTracks().forEach(t=>t.stop());screenStream=null;isScreenSharing=false;if(e.name!=='AbortError')toast(e.message||tr('screenAudioMissing'))}
}
stopScreenShare=async function(){
 const active=screenStream;if(!active)return;
 if(window.__pliShareUi&&window.__pliShareUi.closeScreenCalls)await window.__pliShareUi.closeScreenCalls();
 else{const vt=localStream?.getVideoTracks()[0]||null;
 for(const sender of screenMediaSenders('video'))try{await sender.replaceTrack(vt)}catch(_){}}
 for(const [sender,original] of screenAudioOriginals)try{await sender.replaceTrack(original&&original.readyState==='live'?original:null)}catch(_){}
 screenAudioOriginals=[];
 stopScreenAudioMix();
 active.getTracks().forEach(t=>{t.onended=null;t.stop()});screenStream=null;isScreenSharing=false;
 if($('local'))$('local').srcObject=localStream;hideSelfScreenPreview();
};


/* Correctif de l’idempotence des décisions d’accès, y compris après reconnexion. */
// approvalDecisions est partagé avec le registre central défini plus bas.

const _handleApprovalDecisionHandoff=handleRoomData;
handleRoomData=function(d,conn){
 if(d?.type==='host-left'&&Array.isArray(d.decisions)){
  for(const item of d.decisions){
   if(!item?.member)continue;
   approvalDecisions.set(String(item.member),{approved:!!item.approved,name:String(item.name||'Anonyme'),order:Number(item.order)||0,message:String(item.message||tr('approvalRefused'))});
  }
 }
 return _handleApprovalDecisionHandoff(d,conn);
};
addPendingApproval=function(d,conn){
 const member=String(d?.member||'');
 if(!member||member===localMemberId)return;
 if(bannedMembers.has(member)||bannedName(d.name)){
  try{conn.send({type:'join-refused',message:tr('banDenied')})}catch(_){}
  return;
 }
 const decided=approvalDecisions.get(member);
 if(decided){
  if(decided.approved){
   const known=roomMembers.get(member);
   const rec={id:member,peerId:conn.peer,name:decided.name||known?.name||String(d.name||'Anonyme').slice(0,80),isHost:false,order:decided.order||known?.order||++nextJoinOrder};
   roomMembers.set(member,rec);nextJoinOrder=Math.max(nextJoinOrder,rec.order);
   try{conn.send({type:'join-approved',member,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){}
   broadcastRoomState();updateParticipantCount();
  }else{
   try{conn.send({type:'join-refused',message:decided.message||tr('approvalRefused')})}catch(_){}
   setTimeout(()=>{try{conn.close()}catch(_){}},250);
  }
  return;
 }
 // Un membre déjà présent ne doit jamais redevenir une demande en attente.
 const known=roomMembers.get(member);
 if(known){
  const rec={...known,peerId:conn.peer};roomMembers.set(member,rec);
  approvalDecisions.set(member,{approved:true,name:rec.name||String(d.name||'Anonyme'),order:Number(rec.order)||0,message:''});
  try{conn.send({type:'join-approved',member,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){}
  broadcastRoomState();updateParticipantCount();return;
 }
 const prior=pendingApprovals.get(member);
 pendingApprovals.set(member,{member,name:String(d.name||'Anonyme').slice(0,80),peerId:conn.peer,conn});
 if(!prior)approvalTone();
 if(!requireApproval){approveJoin(member);return}
 renderApprovalQueue();
};
approveJoin=function(member){
 if(!isHost)return;
 const key=String(member),item=pendingApprovals.get(key);if(!item)return;
 pendingApprovals.delete(key);
 const rec={id:item.member,peerId:item.peerId,name:item.name,isHost:false,order:++nextJoinOrder};
 approvalDecisions.set(rec.id,{approved:true,name:rec.name,order:rec.order,message:''});
 roomMembers.set(rec.id,rec);
 try{item.conn.send({type:'join-approved',member:rec.id,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){}
 renderApprovalQueue();broadcastRoomState();updateParticipantCount();
};
rejectJoin=function(member){
 if(!isHost)return;
 const key=String(member),item=pendingApprovals.get(key);if(!item)return;
 pendingApprovals.delete(key);
 const message=tr('approvalRefused');
 approvalDecisions.set(key,{approved:false,name:item.name,order:0,message});
 try{item.conn.send({type:'join-refused',message})}catch(_){}
 renderApprovalQueue();setTimeout(()=>{try{item.conn.close()}catch(_){}},250);
};
const _hangupWithDecisionReset=hangup;
hangup=function(){try{return _hangupWithDecisionReset.apply(this,arguments)}finally{approvalDecisions.clear();}};

/* Aperçu local du même flux d’écran envoyé aux pairs: tuile de contrôle dédiée. */
const SELF_SCREEN_LABELS={fr:'Partage d’écran · aperçu local',en:'Screen share · local preview',es:'Pantalla compartida · vista local',de:'Bildschirmfreigabe · lokale Vorschau',it:'Schermo condiviso · anteprima locale',pt:'Ecrã partilhado · pré-visualização local',nl:'Gedeeld scherm · lokale preview',ar:'مشاركة الشاشة · معاينة محلية'};
let selfScreenTile=null;
function showSelfScreenPreview(stream){
 if(!stream)return;
 if(!selfScreenTile){
  const tile=document.createElement('div');tile.id='selfScreenTile';tile.className='tile self-screen-tile';
  const video=document.createElement('video');video.autoplay=true;video.muted=true;video.playsInline=true;
  const label=document.createElement('div');label.className='label';label.textContent=SELF_SCREEN_LABELS[appLang]||SELF_SCREEN_LABELS.fr;
  tile.append(video,label);$('stage').insertBefore(tile,$('selfTile'));selfScreenTile=tile;
 }
 const video=selfScreenTile.querySelector('video');video.srcObject=stream;Promise.resolve(video.play()).catch(()=>{});
 selfScreenTile.querySelector('.label').textContent=SELF_SCREEN_LABELS[appLang]||SELF_SCREEN_LABELS.fr;
}
function hideSelfScreenPreview(){
 if(!selfScreenTile)return;
 const video=selfScreenTile.querySelector('video');if(video){video.pause();video.srcObject=null;}
 selfScreenTile.remove();selfScreenTile=null;
}
const _startScreenShareWithSelfPreview=startScreenShare;
startScreenShare=async function(){
 const result=await _startScreenShareWithSelfPreview.apply(this,arguments);
 if(isScreenSharing&&screenStream){showSelfScreenPreview(screenStream);const localVideo=$('local');if(localVideo&&localStream)localVideo.srcObject=localStream}
 return result;
};
const _stopScreenShareWithSelfPreview=stopScreenShare;
stopScreenShare=async function(){
 const result=await _stopScreenShareWithSelfPreview.apply(this,arguments);
 hideSelfScreenPreview();
 return result;
};

/* Détection de luminosité faible et correction uniquement sur la vidéo sortante. */
let adaptiveVideoInput=null,adaptiveVideoTrack=null,adaptiveVideoStream=null,adaptiveVideoCanvas=null,adaptiveVideoContext=null,adaptiveVideoElement=null,adaptiveVideoFrame=0,adaptiveVideoLastDraw=0,adaptiveVideoLastSample=0,adaptiveVideoBrightness=1,adaptiveVideoContrast=1;
async function passStopAdaptiveVideo(){
 if(adaptiveVideoFrame)cancelAnimationFrame(adaptiveVideoFrame);adaptiveVideoFrame=0;
 if(adaptiveVideoElement){adaptiveVideoElement.pause();adaptiveVideoElement.srcObject=null;}
 if(adaptiveVideoStream)adaptiveVideoStream.getTracks().forEach(t=>t.stop());
 if(adaptiveVideoTrack&&localStream?.getTracks().includes(adaptiveVideoTrack))localStream.removeTrack(adaptiveVideoTrack);
 if(adaptiveVideoInput&&adaptiveVideoInput.readyState!=='ended'&&localStream&&!localStream.getTracks().includes(adaptiveVideoInput))localStream.addTrack(adaptiveVideoInput);
 adaptiveVideoTrack=null;adaptiveVideoStream=null;adaptiveVideoCanvas=null;adaptiveVideoContext=null;adaptiveVideoElement=null;adaptiveVideoInput=null;
}
async function passStartAdaptiveVideo(){
 if(adaptiveVideoTrack||!localStream||!HTMLCanvasElement.prototype.captureStream)return;
 const input=localStream.getVideoTracks().find(t=>t!==placeholderVideoTrack&&!t._pliPlaceholder);
 if(!input||input.readyState==='ended')return;
 const settings=input.getSettings?.()||{};
 const canvas=document.createElement('canvas');(()=>{const sw=settings.width||640,sh=settings.height||480,sc=Math.min(1,960/sw,720/sh);canvas.width=Math.max(2,Math.round(sw*sc/2)*2);canvas.height=Math.max(2,Math.round(sh*sc/2)*2)})();
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!ctx)return;
 const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=new MediaStream([input]);
 try{await video.play()}catch(_){video.srcObject=null;return}
 adaptiveVideoInput=input;adaptiveVideoCanvas=canvas;adaptiveVideoContext=ctx;adaptiveVideoElement=video;
 adaptiveVideoBrightness=1;adaptiveVideoContrast=1;
 const stream=canvas.captureStream(24),output=stream.getVideoTracks()[0];
 if(!output){stream.getTracks().forEach(t=>t.stop());return}
 adaptiveVideoStream=stream;adaptiveVideoTrack=output;
 localStream.removeTrack(input);localStream.addTrack(output);
 const draw=now=>{
  if(!adaptiveVideoTrack||!adaptiveVideoElement||!localStream)return;
  if(video.readyState>=2&&now-adaptiveVideoLastDraw>=33){
   adaptiveVideoLastDraw=now;
   if(now-adaptiveVideoLastSample>=700){
    adaptiveVideoLastSample=now;
    try{
     ctx.filter='none';ctx.drawImage(video,0,0,canvas.width,canvas.height);
     const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;let total=0,count=0;
     const stride=Math.max(4,Math.floor(data.length/6000/4)*4);
     for(let i=0;i<data.length;i+=stride){total+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];count++}
     const luminance=count?total/count:110;
     const dim=Math.max(0,Math.min(1,(92-luminance)/92));
     adaptiveVideoBrightness=1+dim*.48;
     adaptiveVideoContrast=1+dim*.18;
    }catch(_){}
   }
   ctx.filter=`brightness(${adaptiveVideoBrightness.toFixed(2)}) contrast(${adaptiveVideoContrast.toFixed(2)})`;
   ctx.drawImage(video,0,0,canvas.width,canvas.height);ctx.filter='none';
  }
  adaptiveVideoFrame=requestAnimationFrame(draw);
 };
 adaptiveVideoFrame=requestAnimationFrame(draw);
 await replaceAllVideoSenders(output);
 if($('local'))$('local').srcObject=localStream;
}
const _startPeerAdaptiveVideo=startPeer;
startPeer=async function(){
 if(!adaptiveVideoTrack&&localStream)try{await startAdaptiveVideo()}catch(e){console.warn('Correction de luminosité désactivée',e)}
 return _startPeerAdaptiveVideo.apply(this,arguments);
};
const _toggleCamAdaptiveVideo=toggleCam;
toggleCam=async function(){
 const hadAdaptive=!!adaptiveVideoTrack;
 const result=await _toggleCamAdaptiveVideo.apply(this,arguments);
 if(!hadAdaptive&&localStream&&localStream.getVideoTracks().some(t=>t!==placeholderVideoTrack&&!t._pliPlaceholder))await startAdaptiveVideo().catch(e=>console.warn('Correction de luminosité désactivée',e));
 return result;
};
const _changeDeviceAdaptiveVideo=changeDevice;
changeDevice=async function(kind,id){
 const active=!!adaptiveVideoTrack;
 if(active)await stopAdaptiveVideo();
 const result=await _changeDeviceAdaptiveVideo.apply(this,arguments);
 if(active&&kind==='videoinput'&&localStream)await startAdaptiveVideo().catch(e=>console.warn('Correction de luminosité désactivée',e));
 return result;
};
const _hangupAdaptiveVideo=hangup;
hangup=function(){try{return _hangupAdaptiveVideo.apply(this,arguments)}finally{stopAdaptiveVideo();hideSelfScreenPreview();}};

/* Correctifs ciblés de la passe : invitation persistante, file centralisée et vidéo sortante. */
function passCopyRoomInvite(){
 const link=inviteLink();
 const done=()=>toast(appLang==='fr'?'Lien copié':'Link copied');
 try{
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(link).then(done,()=>inviteFallback(link));return}
 }catch(_){}
 inviteFallback(link);
}
function inviteFallback(link){
 try{const t=document.createElement('textarea');t.value=link;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();const ok=document.execCommand&&document.execCommand('copy');t.remove();if(ok){toast(appLang==='fr'?'Lien copié':'Link copied');return}}catch(_){}
 try{prompt(appLang==='fr'?'Copiez le lien de l’appel :':'Copy the call link:',link)}catch(_){}
}

// Une entrée visuelle et une décision par identifiant stable de membre.
const approvalPeerConnections=new Map();
let approvalRequestSettled=false;
let approvalRequestSent=false;
function decisionFor(member,peerId){const d=approvalDecisions.get(String(member));return d&&(d.peerId==null||String(d.peerId)===String(peerId))?d:null}
function passAddPendingApproval(d,conn){
 const member=String(d?.member||''),peerId=String(conn?.peer||'');if(!member||member===localMemberId)return;
 const decision=decisionFor(member,peerId);
 if(decision){try{conn.send({type:decision.approved?'join-approved':'join-refused',member,host:peer?.id||'pli-'+roomCode,order:decision.order||0,message:decision.message||tr('approvalRefused')})}catch(_){};if(!decision.approved)setTimeout(()=>{try{conn.close()}catch(_){}},250);return}
 if(bannedMembers.has(member)||bannedName(d.name)){try{conn.send({type:'join-refused',message:tr('banDenied')})}catch(_){};approvalDecisions.set(member,{approved:false,peerId,name:String(d.name||'').slice(0,80),message:tr('banDenied'),order:0});return}
 const known=roomMembers.get(member);
 if(known){const rec={...known,peerId};roomMembers.set(member,rec);const dec={approved:true,peerId,name:rec.name||String(d.name||'Anonyme').slice(0,80),order:Number(rec.order)||0,message:''};approvalDecisions.set(member,dec);try{conn.send({type:'join-approved',member,host:peer?.id||'pli-'+roomCode,order:dec.order})}catch(_){};return}
 const prior=pendingApprovals.get(member);const item={member,name:String(d.name||prior?.name||'Anonyme').slice(0,80),peerId,conn};pendingApprovals.set(member,item);
 if(!prior)approvalTone();
 if(!requireApproval){approveJoin(member);return}
 renderApprovalQueue();
}
function passApproveJoin(member){
 if(!isHost)return;const key=String(member),item=pendingApprovals.get(key);if(!item){const d=approvalDecisions.get(key);if(d?.approved&&d.peerId){const c=roomDataConnections.get(d.peerId);try{c?.send({type:'join-approved',member:key,host:peer?.id||'pli-'+roomCode,order:d.order||0})}catch(_){}}return}
 pendingApprovals.delete(key);let rec=roomMembers.get(key);if(!rec)rec={id:key,peerId:item.peerId,name:item.name,isHost:false,order:++nextJoinOrder};else rec={...rec,peerId:item.peerId};
 roomMembers.set(key,rec);approvalDecisions.set(key,{approved:true,peerId:item.peerId,name:rec.name,order:Number(rec.order)||0,message:''});
 try{item.conn?.send({type:'join-approved',member:key,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){}
 renderApprovalQueue();broadcastRoomState();updateParticipantCount();
}
function passRejectJoin(member){
 if(!isHost)return;const key=String(member),item=pendingApprovals.get(key);if(!item){const d=approvalDecisions.get(key);if(d&&!d.approved)return;return}
 pendingApprovals.delete(key);const message=tr('approvalRefused');approvalDecisions.set(key,{approved:false,peerId:item.peerId,name:item.name,order:0,message});
 try{item.conn?.send({type:'join-refused',member:key,message})}catch(_){}
 renderApprovalQueue();setTimeout(()=>{try{item.conn?.close()}catch(_){}},250);
}
addPendingApproval=passAddPendingApproval;approveJoin=passApproveJoin;rejectJoin=passRejectJoin;copyRoomInvite=passCopyRoomInvite;
const serializeApprovalDecisionsBase=typeof serializeApprovalDecisions==='function'?serializeApprovalDecisions:null;
function passSerializeApprovalDecisions(){return [...approvalDecisions.entries()].map(([member,d])=>({member,approved:!!d.approved,peerId:String(d.peerId||''),name:String(d.name||''),order:Number(d.order)||0,message:String(d.message||'')}))}
serializeApprovalDecisions=passSerializeApprovalDecisions;
const setupDataCentralBase=setupData;
setupData=function(conn){
 if(!conn||conn._pliCentralDataHandlers)return;conn._pliCentralDataHandlers=true;
 if(conn.peer){approvalPeerConnections.set(String(conn.peer),conn);roomDataConnections.set(conn.peer,conn)}dataConn=conn;
 conn.on('open',()=>{
  if(!isHost&&conn.peer==='pli-'+roomCode){
   if(!approvalRequestSettled&&!approvalRequestSent){approvalRequestSent=true;try{conn.send({type:'join-request',member:localMemberId,name:myName})}catch(_){}}
   return;
  }
  const me=roomMembers.get(localMemberId);if(me){me.peerId=peer?.id||me.peerId;me.isHost=isHost}
  try{conn.send({type:conn._meshDirect?'direct-hello':'hello',member:localMemberId,value:myName,order:me?.order||0,isHost})}catch(_){}
  if(isHost)sendRoomState(conn);
  try{conn.send({type:'mic',value:isMicOn,member:localMemberId});conn.send({type:'cam',value:isCamOn,member:localMemberId})}catch(_){}
  ensurePeerMesh();
 });
 conn.on('data',d=>{
  if(d?.type==='join-request'&&isHost){addPendingApproval(d,conn);return}
  if(d?.type==='join-approved'&&!isHost){approvalRequestSettled=true;approvalRequestSent=false;clearTimeout(joinTimer);receiveJoinApproved(d,conn);return}
  if(d?.type==='join-refused'&&!isHost){approvalRequestSettled=true;approvalRequestSent=false;clearTimeout(joinTimer);approvalRefusedPending=true;setWaitingApproval(false);toast(d.message||tr('approvalRefused'));setTimeout(()=>hangup(),700);return}
  if(d?.type==='host-left'&&Array.isArray(d.decisions)){for(const x of d.decisions)if(x?.member)approvalDecisions.set(String(x.member),{approved:!!x.approved,peerId:String(x.peerId||''),name:String(x.name||'Anonyme'),order:Number(x.order)||0,message:String(x.message||tr('approvalRefused'))})}
  handleRoomData(d,conn);
 });
 conn.on('close',()=>{
  if(approvalPeerConnections.get(String(conn.peer))===conn)approvalPeerConnections.delete(String(conn.peer));
  if(roomDataConnections.get(conn.peer)===conn)roomDataConnections.delete(conn.peer);
  if(dataConn===conn)dataConn=allConnections()[0]||null;
  if(isHost&&conn.peer){for(const [id,m] of roomMembers)if(m.peerId===conn.peer&&!approvalPeerConnections.has(String(conn.peer)))roomMembers.delete(id);broadcastRoomState();updateParticipantCount()}
  else if(!isHost&&conn.peer==='pli-'+roomCode&&!intentionalHangup&&!approvalRefusedPending&&!waitingForApproval){/* grâce présence : migration seulement si le signal ne revient pas */};
 });
 conn.on('error',e=>console.warn('Data mesh',e));
};
const connectToHostCentralBase=connectToHost;
connectToHost=function(hostId){approvalRequestSettled=false;approvalRequestSent=false;clearTimeout(joinTimer);waitingForApproval=true;setWaitingApproval(true);const conn=peer.connect(hostId,{reliable:true});setupData(conn);joinTimer=setTimeout(()=>{if(waitingForApproval&&!intentionalHangup)$('remoteLabel').textContent=tr('approvalTimeout')},20000)};

// Éclaircissement adaptatif: luminance mesurée à petite taille, calcul pixel manuel,
// hystérésis + rampe temporelle et minuterie indépendante de requestAnimationFrame.
let adaptiveVideoEnabled=true;
try{adaptiveVideoEnabled=localStorage.getItem('pliAdaptiveBrightness')!=='false'}catch(_){}
let adaptiveOutputTimer=0,adaptiveTargetBright=1,adaptiveCurrentBright=1,adaptiveDark=false;
function videoLuminance(pixels){let sum=0,n=0;for(let i=0;i<pixels.length;i+=4){sum+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];n++}return n?sum/n:0}
function videoSenderList(){const out=new Set();const calls=[...meshCalls.values()];if(currentCall)calls.push(currentCall);for(const call of calls){const pc=call?.peerConnection;if(!pc)continue;const trans=pc.getTransceivers?.()||[];for(const t of trans){const kind=t.sender?.track?.kind||t.receiver?.track?.kind||t.mid&&t.sender?.track?.kind;if(kind==='video'&&t.sender)out.add(t.sender)}for(const s of pc.getSenders?.()||[])if(s.track?.kind==='video')out.add(s)}return [...out]}
async function passReplaceAllVideoSenders(track){for(const sender of videoSenderList())try{await sender.replaceTrack(track||null)}catch(e){console.warn('replaceTrack vidéo',e)}}
function adaptivePixelTransform(image,gain=1,gamma=1){const d=image.data;if(gain===1&&gamma===1)return image;for(let i=0;i<d.length;i+=4){for(let c=0;c<3;c++){const x=d[i+c]/255;d[i+c]=Math.min(255,Math.round(255*Math.pow(Math.min(1,x*gain),gamma)))}}return image}
async function passStopAdaptiveVideo(){
 if(adaptiveOutputTimer){clearInterval(adaptiveOutputTimer);adaptiveOutputTimer=0}if(adaptiveVideoFrame){cancelAnimationFrame(adaptiveVideoFrame);adaptiveVideoFrame=0}
 const input=adaptiveVideoInput,output=adaptiveVideoTrack;
 try{await passReplaceAllVideoSenders(input)}catch(_){}
 try{adaptiveVideoElement?.pause();adaptiveVideoElement.srcObject=null}catch(_){}
 if(output){localStream?.removeTrack(output);output.stop()}if(input&&input.readyState!=='ended'&&localStream&&!localStream.getTracks().includes(input))localStream.addTrack(input);
 adaptiveVideoTrack=null;adaptiveVideoStream=null;adaptiveVideoCanvas=null;adaptiveVideoContext=null;adaptiveVideoElement=null;adaptiveVideoInput=null;adaptiveDark=false;adaptiveCurrentBright=1;adaptiveTargetBright=1;
 if($('local')&&localStream)$('local').srcObject=localStream;
}
async function passStartAdaptiveVideo(){
 if(!adaptiveVideoEnabled||adaptiveVideoTrack||!localStream||!HTMLCanvasElement.prototype.captureStream||isScreenSharing)return;
 const input=localStream.getVideoTracks().find(t=>t!==placeholderVideoTrack&&!t._pliPlaceholder&&!t._pliAdaptive);
 if(!input||input.readyState==='ended')return;
 let stream=null;
 try{
  const settings=input.getSettings?.()||{},canvas=document.createElement('canvas');(()=>{const sw=settings.width||640,sh=settings.height||480,sc=Math.min(1,960/sw,720/sh);canvas.width=Math.max(2,Math.round(sw*sc/2)*2);canvas.height=Math.max(2,Math.round(sh*sc/2)*2)})();
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!ctx)throw Error('Canvas 2D indisponible');
  const sample=document.createElement('canvas');sample.width=80;sample.height=60;const sampleCtx=sample.getContext('2d',{willReadFrequently:true});if(!sampleCtx)throw Error('Mesure luminance indisponible');
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=new MediaStream([input]);await video.play();
  stream=canvas.captureStream(24);const output=stream.getVideoTracks()[0];if(!output)throw Error('captureStream sans piste vidéo');output._pliAdaptive=true;
  adaptiveVideoInput=input;adaptiveVideoElement=video;adaptiveVideoCanvas=canvas;adaptiveVideoContext=ctx;adaptiveVideoStream=stream;adaptiveVideoTrack=output;adaptiveDark=false;adaptiveCurrentBright=adaptiveTargetBright=1;
  localStream.removeTrack(input);localStream.addTrack(output);
  const render=()=>{if(!adaptiveVideoTrack||video.readyState<2)return;try{
   sampleCtx.drawImage(video,0,0,80,60);const luminance=videoLuminance(sampleCtx.getImageData(0,0,80,60).data);
   if(!adaptiveDark&&luminance<82)adaptiveDark=true;else if(adaptiveDark&&luminance>118)adaptiveDark=false;
   adaptiveTargetBright=adaptiveDark?1.75:1;
   adaptiveCurrentBright+=(adaptiveTargetBright-adaptiveCurrentBright)*.12;
   const gamma=adaptiveDark ? .76 : 1,gain=adaptiveCurrentBright;
   ctx.drawImage(video,0,0,canvas.width,canvas.height);
   if(adaptiveDark&&gain>1.01){const frame=ctx.getImageData(0,0,canvas.width,canvas.height);ctx.putImageData(adaptivePixelTransform(frame,gain,gamma),0,0)}
  }catch(e){console.warn('Traitement luminosité',e);void passStopAdaptiveVideo()}};
  adaptiveOutputTimer=setInterval(render,55);render();await passReplaceAllVideoSenders(output);if($('local'))$('local').srcObject=localStream;
 }catch(e){if(stream)stream.getTracks().forEach(t=>t.stop());try{await passReplaceAllVideoSenders(input)}catch(_){};if(localStream&&!localStream.getTracks().includes(input)&&input.readyState!=='ended')localStream.addTrack(input);adaptiveVideoTrack=null;adaptiveVideoInput=null;adaptiveVideoStream=null;adaptiveVideoCanvas=null;adaptiveVideoContext=null;adaptiveVideoElement=null;console.warn('Luminosité adaptative indisponible, piste caméra conservée',e)}
}
function passEnsureAdaptiveVideo(){if(adaptiveVideoEnabled&&isCamOn&&!isScreenSharing&&localStream?.getVideoTracks().some(t=>t!==placeholderVideoTrack&&!t._pliPlaceholder&&!t._pliAdaptive))passStartAdaptiveVideo().catch(e=>console.warn(e))}
function passRenderAdaptiveSetting(){const c=$('settingsContent');if(!c||activeSettingsTab!=='video'||c.querySelector('#prefAdaptiveBrightness'))return;const label=document.createElement('label');label.innerHTML='<input type="checkbox" id="prefAdaptiveBrightness"> <span>Éclaircir automatiquement la vidéo en pièce sombre</span>';c.append(label);const input=label.querySelector('input');input.checked=adaptiveVideoEnabled;input.onchange=()=>{adaptiveVideoEnabled=input.checked;try{localStorage.setItem('pliAdaptiveBrightness',String(adaptiveVideoEnabled))}catch(_){};if(adaptiveVideoEnabled)passEnsureAdaptiveVideo();else stopAdaptiveVideo()}}
replaceAllVideoSenders=passReplaceAllVideoSenders;stopAdaptiveVideo=passStopAdaptiveVideo;startAdaptiveVideo=passStartAdaptiveVideo;ensureAdaptiveVideo=passEnsureAdaptiveVideo;
const renderAdaptiveSettingsBase=renderSettings;renderSettings=function(){renderAdaptiveSettingsBase();passRenderAdaptiveSetting()};
const startPeerEnsureAdaptiveBase=startPeer;startPeer=function(){try{Promise.resolve(passEnsureAdaptiveVideo()).catch(e=>console.warn('Éclaircissement vidéo ignoré',e))}catch(e){console.warn('Éclaircissement vidéo ignoré',e)};return _startPeerApproval.apply(this,arguments)};
const toggleCamEnsureAdaptiveBase=toggleCam;toggleCam=async function(){const r=await toggleCamEnsureAdaptiveBase.apply(this,arguments);if(isCamOn)passEnsureAdaptiveVideo();else if(adaptiveVideoTrack)await passStopAdaptiveVideo();return r};
const changeDeviceEnsureAdaptiveBase=changeDevice;changeDevice=async function(kind,id){const active=adaptiveVideoEnabled&&kind==='videoinput';if(active&&adaptiveVideoTrack)await passStopAdaptiveVideo();const r=await changeDeviceEnsureAdaptiveBase.apply(this,arguments);if(active&&isCamOn)passEnsureAdaptiveVideo();return r};
const qcApplyAdaptiveBase=qcApply;qcApply=async function(pc){const r=await qcApplyAdaptiveBase(pc);if(adaptiveVideoTrack)await passReplaceAllVideoSenders(adaptiveVideoTrack);return r};
const startScreenAdaptiveBase=startScreenShare;startScreenShare=async function(){if(adaptiveVideoTrack)await passStopAdaptiveVideo();const r=await startScreenAdaptiveBase.apply(this,arguments);return r};
const stopScreenAdaptiveBase=stopScreenShare;stopScreenShare=async function(){const r=await stopScreenAdaptiveBase.apply(this,arguments);if(adaptiveVideoEnabled)passEnsureAdaptiveVideo();return r};
const hangupAdaptiveFinalBase=hangup;hangup=function(){try{return hangupAdaptiveFinalBase.apply(this,arguments)}finally{if(adaptiveOutputTimer)clearInterval(adaptiveOutputTimer);adaptiveOutputTimer=0}};


/* File d'attente unifiée : une seule Map (pending / approved / rejected), une ligne par membre. */
function approvalPendingEntries(){return [...approvalRegistry.entries()].filter(([,v])=>v?.state==='pending')}
function approvalDecisionFor(member){const v=approvalRegistry.get(String(member));return v&&v.state!=='pending'?v:null}
serializePendingApprovals=function(){return approvalPendingEntries().map(([member,x])=>({member,name:String(x.name||''),peerId:String(x.peerId||'')}))};
serializeApprovalDecisions=function(){return [...approvalRegistry.entries()].filter(([,v])=>v?.state==='approved'||v?.state==='rejected').map(([member,v])=>({member,approved:v.state==='approved',peerId:String(v.peerId||''),name:String(v.name||''),order:Number(v.order)||0,message:String(v.message||'')}))};
function approvalBadge(){let b=$('approvalCount');if(!b){const control=$('btnPeople');if(!control)return null;b=document.createElement('i');b.id='approvalCount';b.className='approval-count';b.setAttribute('aria-label','Demandes en attente');control.append(b)}const n=approvalPendingEntries().length;b.textContent=String(n);b.classList.toggle('hidden',!n);return b}
function ensureApprovalList(){let box=$('pendingList');if(!box){const panel=$('peoplePanel');if(!panel)return null;box=document.createElement('section');box.id='pendingList';box.className='pending-list';const people=$('peopleList');panel.insertBefore(box,people)}return box}
function openPeopleForRequest(){const panel=$('peoplePanel');if(panel){$('chatPanel')?.classList.remove('open');panel.classList.add('open');renderPeople()}}
function approvalToast(item){const region=$('toastRegion');if(!region)return;const t=document.createElement('button');t.type='button';t.className='toast join-request-toast';t.textContent=`${item.name} demande à rejoindre`;t.setAttribute('aria-label',`${item.name} demande à rejoindre. Ouvrir Participants`);t.onclick=()=>{openPeopleForRequest();t.remove()};region.append(t);setTimeout(()=>t.remove(),5200)}
function renderPendingApprovals(){
 const box=ensureApprovalList();if(!box)return;box.replaceChildren();const entries=approvalPendingEntries();
 if(!isHost||!entries.length){box.hidden=true;box.classList.add('hidden');approvalBadge();return}
 box.hidden=false;box.classList.remove('hidden');const heading=document.createElement('h3');heading.textContent=`En attente (${entries.length})`;box.append(heading);
 for(const [member,item] of entries){const row=document.createElement('div');row.className='pending-person';row.dataset.member=member;const avatar=document.createElement('span');avatar.className='av';avatar.textContent=String(item.name||'?').trim().slice(0,1)||'?';const name=document.createElement('span');name.className='pending-name';name.textContent=item.name||'Anonyme';const actions=document.createElement('span');actions.className='pending-actions';const yes=document.createElement('button');yes.type='button';yes.className='pending-accept';yes.textContent=tr('approveAccept');yes.onclick=()=>approveJoin(member);const no=document.createElement('button');no.type='button';no.className='pending-reject';no.textContent=tr('approveReject');no.onclick=()=>rejectJoin(member);actions.append(yes,no);row.append(avatar,name,actions);box.append(row)}approvalBadge();
}
renderApprovalQueue=function(){const old=$('approvalQueue');if(old)old.remove();renderPendingApprovals()};
ensureWaitingScreen=function(){const old=$('waitingApproval');if(old){old.classList.add('hidden');old.remove()}return null};
setWaitingApproval=function(on){waitingForApproval=!!on;const old=$('waitingApproval');if(old)old.remove();if(on&&$('remoteLabel'))$('remoteLabel').textContent=tr('approvalWaiting')};
renderPeople=function(){
 const members=[...roomMembers.values()].filter(m=>!bannedMembers.has(m.id));const row=m=>{const self=m.id===localMemberId;let controls='';if(isHost&&!self)controls=`<span class="participant-actions"><button class="participant-action" aria-label="${tr('mute')} ${escapeHtml(m.name||'')}" title="${tr('mute')}" onclick="moderate('mute','${escapeHtml(m.id)}')">🎙</button><button class="participant-action ban-action" aria-label="${tr('ban')} ${escapeHtml(m.name||'')}" title="${tr('ban')}" onclick="moderate('ban','${escapeHtml(m.id)}')">⛔</button></span>`;return `<li data-member="${escapeHtml(m.id)}"><span class="av">${escapeHtml((m.name||'?')[0])}</span><span class="nm">${escapeHtml(m.name||'?')}${self?' <i class="muted">('+tr('me')+')</i>':''}${m.isHost?' <i class="host-badge">'+tr('host')+'</i>':''}</span>${m.hand?'<span>✋</span>':''}<span class="st on"></span>${controls}</li>`};const list=$('peopleList');if(list)list.innerHTML=members.map(row).join('')||`<li class="empty">${tr('waiting')}</li>`;renderPendingApprovals();
};
addPendingApproval=function(d,conn){
 if(!isHost)return;const peerId=String(conn?.peer||'');const member=String(d?.member||peerId||'');if(!member||member===localMemberId)return;
 const prior=approvalRegistry.get(member);
 if(prior&&prior.state==='approved'){
  const known=roomMembers.get(member),rec={id:member,peerId,name:prior.name||known?.name||String(d.name||'Anonyme').slice(0,80),isHost:false,order:Number(prior.order)||known?.order||++nextJoinOrder};roomMembers.set(member,rec);prior.peerId=peerId;prior.name=rec.name;prior.order=rec.order;try{conn?.send({type:'join-approved',member,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){};broadcastRoomState();updateParticipantCount();return;
 }
 if(prior&&prior.state==='rejected'){try{conn?.send({type:'join-refused',member,message:prior.message||tr('approvalRefused')})}catch(_){};setTimeout(()=>{try{conn?.close()}catch(_){}},250);return}
 if(bannedMembers.has(member)||bannedName(d?.name)){const message=tr('banDenied');approvalRegistry.set(member,{state:'rejected',member,peerId,name:String(d.name||'Anonyme').slice(0,80),message,order:0});try{conn?.send({type:'join-refused',member,message})}catch(_){};renderPendingApprovals();return}
 if(roomMembers.has(member)){const known=roomMembers.get(member);approvalRegistry.set(member,{state:'approved',member,peerId,name:known.name||String(d.name||'Anonyme').slice(0,80),order:Number(known.order)||0});try{conn?.send({type:'join-approved',member,host:peer?.id||'pli-'+roomCode,order:Number(known.order)||0})}catch(_){};return}
 const isNew=!prior||prior.state!=='pending';const item={...(prior||{}),state:'pending',member,name:String(d?.name||prior?.name||'Anonyme').slice(0,80),peerId,conn};approvalRegistry.set(member,item);
 if(isNew){approvalTone();approvalToast(item)}renderPendingApprovals();if(!requireApproval)approveJoin(member);
};
approveJoin=function(member){if(!isHost)return;const key=String(member),item=approvalRegistry.get(key);if(!item||item.state!=='pending')return;let rec=roomMembers.get(key);if(!rec)rec={id:key,peerId:item.peerId,name:item.name,isHost:false,order:++nextJoinOrder};else rec={...rec,peerId:item.peerId,name:item.name||rec.name};roomMembers.set(key,rec);approvalRegistry.set(key,{state:'approved',member:key,peerId:item.peerId,name:rec.name,order:Number(rec.order)||0,message:''});try{item.conn?.send({type:'join-approved',member:key,host:peer?.id||'pli-'+roomCode,order:rec.order})}catch(_){};renderPendingApprovals();broadcastRoomState();updateParticipantCount()};
rejectJoin=function(member){if(!isHost)return;const key=String(member),item=approvalRegistry.get(key);if(!item||item.state!=='pending')return;const message=tr('approvalRefused');approvalRegistry.set(key,{state:'rejected',member:key,peerId:item.peerId,name:item.name,order:0,message});try{item.conn?.send({type:'join-refused',member:key,message})}catch(_){};renderPendingApprovals();setTimeout(()=>{try{item.conn?.close()}catch(_){}},250)};
function passHandleUnifiedApprovalData(d,conn){
 if(d?.type==='join-request'&&isHost){addPendingApproval(d,conn);return true}
 if(d?.type==='join-approved'&&!isHost){approvalRequestSettled=true;approvalRequestSent=false;clearTimeout(joinTimer);receiveJoinApproved(d,conn);return true}
 if(d?.type==='join-refused'&&!isHost){approvalRequestSettled=true;approvalRequestSent=false;clearTimeout(joinTimer);approvalRefusedPending=true;setWaitingApproval(false);toast(d.message||tr('approvalRefused'));setTimeout(()=>hangup(),700);return true}
 if(d?.type==='host-left'&&Array.isArray(d.decisions)){for(const x of d.decisions)if(x?.member){const member=String(x.member),state=x.approved?'approved':'rejected';approvalRegistry.set(member,{state,member,peerId:String(x.peerId||''),name:String(x.name||'Anonyme'),order:Number(x.order)||0,message:String(x.message||tr('approvalRefused'))})}}
 return false;
}
handleRoomData=function(d,conn){if(passHandleUnifiedApprovalData(d,conn))return;const safe=d?.type==='host-left'&&Array.isArray(d.decisions)?{...d,decisions:[]}:d;return handleRoomDataBaseUnified(safe,conn)};
/* Les callbacks de données sont centralisés et idempotents : pas de popup ni de double abonnement. */
const handleRoomDataBaseUnified=(function(){return _handleApprovalDecisionHandoff})();// délégation au flux salle déjà chaîné
setupData=function(conn){
 if(!conn||conn._pliUnifiedApprovalHandlers)return;conn._pliUnifiedApprovalHandlers=true;if(conn.peer)roomDataConnections.set(conn.peer,conn);dataConn=conn;
 conn.on('open',()=>{if(!isHost&&conn.peer==='pli-'+roomCode){if(!approvalRequestSettled&&!approvalRequestSent){approvalRequestSent=true;try{conn.send({type:'join-request',member:localMemberId,name:myName})}catch(_){}}return}const me=roomMembers.get(localMemberId);if(me){me.peerId=peer?.id||me.peerId;me.isHost=isHost}try{conn.send({type:conn._meshDirect?'direct-hello':'hello',member:localMemberId,value:myName,order:me?.order||0,isHost})}catch(_){};if(isHost)sendRoomState(conn);try{conn.send({type:'mic',value:isMicOn,member:localMemberId});conn.send({type:'cam',value:isCamOn,member:localMemberId})}catch(_){};ensurePeerMesh()});
 conn.on('data',d=>{if(passHandleUnifiedApprovalData(d,conn))return;const safe=d?.type==='host-left'&&Array.isArray(d.decisions)?{...d,decisions:[]}:d;handleRoomDataBaseUnified(safe,conn)});
 conn.on('close',()=>{if(dataConn===conn)dataConn=allConnections()[0]||null;if(conn.peer)roomDataConnections.delete(conn.peer);if(isHost&&conn.peer){/* canal fermé : grâce de présence, pas de retrait immédiat */}else if(!isHost&&conn.peer==='pli-'+roomCode&&!intentionalHangup&&!approvalRefusedPending&&!waitingForApproval){/* grâce présence : migration seulement si le signal ne revient pas */}});
 conn.on('error',e=>console.warn('Data mesh',e));
};
const addUnifiedApprovalInit=()=>{const old=$('approvalQueue');if(old)old.remove();ensureWaitingScreen();renderPendingApprovals()};window.addEventListener('DOMContentLoaded',addUnifiedApprovalInit,{once:true});


/* Traitement sortant final : statistiques robustes (moyenne + percentiles), lift des ombres permanent, gain réactif plafonné à 3×. */
let adaptiveStats={mean:128,p10:90,p25:105,p50:128,p90:190},adaptiveGain=1.04,adaptiveGamma=.96,adaptiveContrast=1.02,adaptiveLift=3,adaptiveLastMean=128,adaptiveSampleCanvas=null,adaptiveSampleContext=null;
function videoLuminanceStats(pixels){const vals=[];let total=0,count=0;for(let i=0;i<pixels.length;i+=4){const y=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];vals.push(y);total+=y;count++}vals.sort((a,b)=>a-b);const at=q=>vals.length?vals[Math.min(vals.length-1,Math.floor((vals.length-1)*q))]:0;return{mean:count?total/count:0,p10:at(.10),p25:at(.25),p50:at(.50),p90:at(.90)}}
videoLuminance=px=>videoLuminanceStats(px).mean;
adaptivePixelTransform=function(image,gain=1,gamma=1,contrast=1,lift=0){const d=image.data;for(let i=0;i<d.length;i+=4){for(let c=0;c<3;c++){let x=d[i+c]/255;x=Math.min(1,Math.max(0,x*gain));x=Math.pow(x,gamma);x=(x-.5)*contrast+.5+(lift/255);d[i+c]=Math.max(0,Math.min(255,Math.round(x*255)))}}return image};
passStopAdaptiveVideo=async function(){if(adaptiveVideoFrame){cancelAnimationFrame(adaptiveVideoFrame);adaptiveVideoFrame=0}if(adaptiveOutputTimer){clearInterval(adaptiveOutputTimer);adaptiveOutputTimer=0}const input=adaptiveVideoInput,output=adaptiveVideoTrack;try{await passReplaceAllVideoSenders(input)}catch(_){}try{adaptiveVideoElement?.pause();if(adaptiveVideoElement)adaptiveVideoElement.srcObject=null}catch(_){}if(output){localStream?.removeTrack(output);try{output.stop()}catch(_){}}if(input&&input.readyState!=='ended'&&localStream&&!localStream.getTracks().includes(input))localStream.addTrack(input);adaptiveVideoTrack=null;adaptiveVideoStream?.getTracks().forEach(t=>{if(t!==output)t.stop()});adaptiveVideoStream=null;adaptiveVideoCanvas=null;adaptiveVideoContext=null;adaptiveVideoElement=null;adaptiveVideoInput=null;adaptiveSampleCanvas=null;adaptiveSampleContext=null;adaptiveGain=1.04;adaptiveGamma=.96;adaptiveContrast=1.02;adaptiveLift=3;if($('local')&&localStream&&!isScreenSharing)$('local').srcObject=localStream};
passStartAdaptiveVideo=async function(){
 if(!adaptiveVideoEnabled||adaptiveVideoTrack||!localStream||!HTMLCanvasElement.prototype.captureStream||isScreenSharing)return;
 const input=localStream.getVideoTracks().find(t=>t!==placeholderVideoTrack&&!t._pliPlaceholder&&!t._pliAdaptive);if(!input||input.readyState==='ended')return;
 let stream=null;try{const settings=input.getSettings?.()||{},canvas=document.createElement('canvas');(()=>{const sw=settings.width||640,sh=settings.height||480,sc=Math.min(1,960/sw,720/sh);canvas.width=Math.max(2,Math.round(sw*sc/2)*2);canvas.height=Math.max(2,Math.round(sh*sc/2)*2)})();const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!ctx)throw Error('Canvas indisponible');ctx.imageSmoothingQuality='high';
 adaptiveSampleCanvas=document.createElement('canvas');adaptiveSampleCanvas.width=80;adaptiveSampleCanvas.height=60;adaptiveSampleContext=adaptiveSampleCanvas.getContext('2d',{willReadFrequently:true});if(!adaptiveSampleContext)throw Error('Échantillonnage indisponible');
 const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=new MediaStream([input]);await video.play();stream=canvas.captureStream(24);const output=stream.getVideoTracks()[0];if(!output)throw Error('captureStream sans piste vidéo');output._pliAdaptive=true;adaptiveVideoInput=input;adaptiveVideoElement=video;adaptiveVideoCanvas=canvas;adaptiveVideoContext=ctx;adaptiveVideoStream=stream;adaptiveVideoTrack=output;adaptiveLastMean=adaptiveStats.mean=128;adaptiveGain=1.04;adaptiveGamma=.96;adaptiveContrast=1.02;adaptiveLift=3;
 localStream.removeTrack(input);localStream.addTrack(output);
 const draw=()=>{if(!adaptiveVideoTrack||!adaptiveVideoElement||video.readyState<2)return;try{
  const now=performance.now();adaptiveSampleContext.drawImage(video,0,0,80,60);const stats=videoLuminanceStats(adaptiveSampleContext.getImageData(0,0,80,60).data);adaptiveStats=stats;
  const drop=adaptiveLastMean-stats.mean;adaptiveLastMean=stats.mean;
  const darkness=Math.max(0,Math.min(1,(112-stats.mean)/100));
  const targetGain=Math.min(3,Math.max(1.035,1.04+darkness*1.95+Math.max(0,drop-8)/46));
  const targetGamma=stats.p25<42?.67:stats.p25<68?.74:stats.mean<100?.81:stats.mean<145?.88:.94;
  const targetContrast=stats.mean<80?1.10:stats.mean<130?1.07:1.035;
  const targetLift=stats.p10<32?12:stats.p10<60?9:stats.p10<90?6:4;
  const alpha=drop>18?.62:(targetGain<adaptiveGain?.10:.28);
  adaptiveGain+=(targetGain-adaptiveGain)*alpha;adaptiveGamma+=(targetGamma-adaptiveGamma)*Math.max(alpha,.18);adaptiveContrast+=(targetContrast-adaptiveContrast)*.18;adaptiveLift+=(targetLift-adaptiveLift)*.22;
  ctx.filter='none';ctx.drawImage(video,0,0,canvas.width,canvas.height);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);adaptivePixelTransform(frame,adaptiveGain,adaptiveGamma,adaptiveContrast,adaptiveLift);ctx.putImageData(frame,0,0);
 }catch(e){console.warn('Traitement luminosité',e);void passStopAdaptiveVideo()}};
 adaptiveOutputTimer=setInterval(draw,45);draw();await passReplaceAllVideoSenders(output);if($('local')&&!isScreenSharing)$('local').srcObject=localStream;
 }catch(e){if(stream)stream.getTracks().forEach(t=>t.stop());try{await passReplaceAllVideoSenders(input)}catch(_){}if(localStream&&!localStream.getTracks().includes(input)&&input.readyState!=='ended')localStream.addTrack(input);adaptiveVideoTrack=null;adaptiveVideoInput=null;adaptiveVideoStream=null;adaptiveVideoCanvas=null;adaptiveVideoContext=null;adaptiveVideoElement=null;adaptiveSampleCanvas=null;adaptiveSampleContext=null;console.warn('Traitement vidéo indisponible, piste d’origine conservée',e)}
};
stopAdaptiveVideo=passStopAdaptiveVideo;startAdaptiveVideo=passStartAdaptiveVideo;ensureAdaptiveVideo=passEnsureAdaptiveVideo;
// Garde-fou final : une erreur du traitement vidéo ne doit jamais empêcher PeerJS de démarrer.
const _safeAdaptiveStart=passStartAdaptiveVideo;
passStartAdaptiveVideo=async function(){try{return await _safeAdaptiveStart()}catch(e){try{await passStopAdaptiveVideo()}catch(_){};const input=adaptiveVideoInput;if(input&&input.readyState!=='ended'&&localStream&&!localStream.getTracks().includes(input))try{localStream.addTrack(input)}catch(_){};try{await passReplaceAllVideoSenders(input||localStream?.getVideoTracks().find(t=>!t._pliAdaptive)||null)}catch(_){};adaptiveVideoTrack=null;adaptiveVideoInput=null;adaptiveVideoStream=null;adaptiveVideoCanvas=null;adaptiveVideoContext=null;adaptiveVideoElement=null;console.warn('Éclaircissement vidéo désactivé; caméra d’origine conservée',e)}};
startAdaptiveVideo=passStartAdaptiveVideo;
const _safeEnsureAdaptive=passEnsureAdaptiveVideo;
passEnsureAdaptiveVideo=function(){try{const result=_safeEnsureAdaptive();if(result&&typeof result.catch==='function')result.catch(e=>console.warn('Éclaircissement vidéo ignoré',e))}catch(e){console.warn('Éclaircissement vidéo ignoré',e)}};
ensureAdaptiveVideo=passEnsureAdaptiveVideo;
