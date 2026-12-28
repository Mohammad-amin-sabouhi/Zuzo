'use strict';
/* ================================================================
   GROK v3 — CORE: state, auth, menus, modals, navigation
================================================================ */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now = () => Date.now();

/* ---------- icons ---------- */
const IC = {
  grokLogo:'<svg viewBox="0 0 24 24" fill="currentColor" style="width:100%;height:100%"><path d="M3.2 3.2 20.8 12 3.2 20.8l3.03-8.8L3.2 3.2zm2.98 8.8-1.9 5.52L16.5 12 4.28 6.48l1.9 5.52z"/></svg>',
  plus:'<svg class="ic" viewBox="0 0 24 24" style="stroke-width:2"><path d="M12 5v14M5 12h14"/></svg>',
  search:'<svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  panel:'<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9.5 4v16"/></svg>',
  lib:'<svg class="ic" viewBox="0 0 24 24"><path d="M5 4h3.5v16H5zM10.2 4h3.6v16h-3.6zM15.9 5.2l3.4 14.2"/></svg>',
  bot:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m13 7.5 1.6 2.8M17 6.8l1 1.8" style="stroke-width:2.4"/></svg>',
  grid:'<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
  pin:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 17v5M8 3h8l-1 6 3 3v2H6v-2l3-3z"/></svg>',
  trash:'<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  pencil:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  share:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  dots:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none"/></svg>',
  copy:'<svg class="ic" viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  check:'<svg class="ic" viewBox="0 0 24 24"><path d="m5 13 4 4L19 7"/></svg>',
  x:'<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  down:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>',
  refresh:'<svg class="ic" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.3M21 3v6h-6"/></svg>',
  thumbup:'<svg class="ic" viewBox="0 0 24 24"><path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zm0 0 4-7a2.4 2.4 0 0 1 2.4 2.4V10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7"/></svg>',
  thumbdown:'<svg class="ic" viewBox="0 0 24 24"><path d="M17 13V4h3a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1zm0 0-4 7a2.4 2.4 0 0 1-2.4-2.4V14H5a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 6.2 4H17"/></svg>',
  file:'<svg class="ic" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  video:'<svg class="ic" viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-3v10l-6-3z"/></svg>',
  mic:'<svg class="ic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  priv:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v4M12 21v-4M3 12h4M21 12h-4"/><circle cx="12" cy="12" r="2.5"/></svg>',
  star:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 2 14.4 9H21l-5.2 4.2L17.7 20 12 15.9 6.3 20l1.9-6.8L3 9h6.6z"/></svg>',
  tools:'<svg class="ic" viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.05 5.05L3 17v4h4l5.65-5.65a4 4 0 0 0 5.05-5.05l-2.83 2.83-2.4-2.4z"/></svg>',
  bolt:'<svg class="ic" viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  brain:'<svg class="ic" viewBox="0 0 24 24"><path d="M9.5 3A3.5 3.5 0 0 0 6 6.5c-2 .5-3 2-3 4a4 4 0 0 0 2 3.5A4 4 0 0 0 9 21c1.5 0 2.5-.7 3-1.7.5 1 1.5 1.7 3 1.7a4 4 0 0 0 4-4.5A4 4 0 0 0 21 10.5c0-2-1-3.5-3-4A3.5 3.5 0 0 0 14.5 3c-1 0-2 .5-2.5 1.2A3.4 3.4 0 0 0 9.5 3z"/><path d="M12 4.2V19.3"/></svg>',
  upload:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/></svg>',
  clock:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  eye:'<svg class="ic" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff:'<svg class="ic" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7c2 0 3.8.7 5.2 1.6M22 12s-3.5 7-10 7c-2 0-3.8-.7-5.2-1.6M4 20 20 4"/></svg>',
  globe:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/></svg>',
  plug:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 3v6M15 3v6M6 9h12v3a6 6 0 0 1-12 0zM12 18v3"/></svg>',
  chevR:'<svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  sun:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon:'<svg class="ic" viewBox="0 0 24 24"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg>',
  users:'<svg class="ic" viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21v-1a7 7 0 0 1 14 0v1M16 3.5a4 4 0 0 1 0 8M22 21v-1a7 7 0 0 0-5-6.7"/></svg>',
  send:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  folder:'<svg class="ic" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  workspace:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 3 3 7.5 12 12l9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>',
  key:'<svg class="ic" viewBox="0 0 24 24"><circle cx="8" cy="15" r="4.5"/><path d="m11.5 11.5 8-8M17 3l4 4M15 5l4 4"/></svg>',
  link:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 15l6-6M8 12l-3 3a4 4 0 0 0 6 6l3-3M16 12l3-3a4 4 0 0 0-6-6l-3 3"/></svg>',
  gear:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6A7 7 0 0 0 19 12z"/></svg>',
  door:'<svg class="ic" viewBox="0 0 24 24"><path d="M14 3h5a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-5M10 12h11M14 8l-4 4 4 4M4 3v18"/></svg>',
  bell:'<svg class="ic" viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 19a2 2 0 0 0 4 0"/></svg>',
  shield:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 2 20 5v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z"/><path d="m9 12 2 2 4-4"/></svg>',
  info:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  chat:'<svg class="ic" viewBox="0 0 24 24"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/></svg>',
  mouse:'<svg class="ic" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/></svg>',
};

/* ---------- modes ---------- */
const MODES = [
  {id:'auto',   name:'Auto',   icon:IC.bolt,   desc:'Zuzo بهترین حالت را برای پیام تو انتخاب می‌کند'},
  {id:'fast',   name:'Fast',   icon:IC.star,   desc:'پاسخ‌های سریع'},
  {id:'expert', name:'Expert', icon:IC.brain,  desc:'استدلال عمیق برای مسائل سخت'},
  {id:'build',  name:'Build',  icon:IC.tools,  desc:'ساخت اپ، کد و دیپلوی'},
];

/* ---------- auth ---------- */
const ADMIN_USER = 'admin', ADMIN_PASS = 'admin';
const AUTH_KEY = 'grok-session-v3';
function sessionGet(){ try{ return JSON.parse(sessionStorage.getItem(AUTH_KEY)||'null'); }catch(e){ return null; } }
function sessionSet(v){ try{ v ? sessionStorage.setItem(AUTH_KEY, JSON.stringify(v)) : sessionStorage.removeItem(AUTH_KEY); }catch(e){} }

/* ---------- state ---------- */
const LS_KEY = 'grok-v3';
let S = null;
function defaultState(){
  return {
    theme:'dark', mode:'fast', sidebarCollapsed:false, privateMode:false,
    userName:'admin', userAvatar:'', userBio:'', sidebarSection:'chats',
    settings:{ autoscroll:true, sound:false, lang:'فارسی', defaultProvider:'' },
    appearance:{ accent:'#1d9bf0', charColor:'#f5f2ef', iconStyle:'default', chatBg:'none', chatBgImage:'', chatBgDim:0.34, themePreset:'default', chatBgBlur:0, chatBgFit:'cover', chatBgFluted:false },
    chats:[], activeChatId:null,
    bots:[], rooms:[],
    projects:[], activeProjectId:null,
    library:[], libTab:'all', libView:'grid', libSort:'new', libSearch:'',
    providers:[], chatsExpanded:false, botsExpanded:false,
    server:{ url:'http://127.0.0.1:8787', token:'', connected:false, autoConnect:false, name:'' },
  };
}
function save(){
  if(!S) return;
  try{ localStorage.setItem(LS_KEY, JSON.stringify({...S, chats:S.chats.filter(c=>!c.priv)})); }catch(e){ toast('حافظه مرورگر پر است؛ تغییرات ذخیره نشد'); }
}
function load(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(raw){ S = Object.assign(defaultState(), JSON.parse(raw));
      S.projects.forEach(p=>S.bots.forEach(b=>{ if((p.bots||[]).includes(b.id)||(b.projects||[]).includes(p.id)) link(b,p,true); })); return; }
  }catch(e){}
  S = defaultState();
}

function link(b,p,on){ b.projects=(b.projects||[]).filter(x=>x!==p.id); p.bots=(p.bots||[]).filter(x=>x!==b.id); if(on){ b.projects.push(p.id); p.bots.push(b.id); } }
const busy=new Set();
const EN={"ورود به Zuzo": "Sign in to Zuzo", "برای استفاده از چت، پروژه‌ها و Zuzo Bot وارد شوید": "Sign in to use chat, projects and Zuzo Bot", "نام کاربری": "Username", "رمز عبور": "Password", "نمایش رمز": "Show password", "ورود": "Sign in", "نسخه نمایشی — نام کاربری": "Demo version — username", "· رمز": "· password", "محیط بهینه‌شده برای ایجنت‌ها": "Workspace optimized for agents", "خروج": "Sign out", "پیام خود را بنویسید...": "Write your message...", "ارسال": "Send", "این پیام‌ها هم‌زمان در صفحه چت این Zuzo Bot برای صاحب اکانت هم ظاهر می‌شوند": "These messages also appear in this Zuzo Bot’s chat for the account owner", "گفتگوی جدید": "New chat", "باز کردن سایدبار": "Open sidebar", "جستجو": "Search", "تنظیمات": "Settings", "بستن سایدبار": "Close sidebar", "کتابخانه": "Library", "ساخت Zuzo Bot جدید": "Create Zuzo Bot", "اتاق‌ها": "Rooms", "ساخت اتاق": "Create room", "پروژه‌ها": "Projects", "ساخت پروژه جدید": "Create project", "گفتگوها": "Chats", "نمایش بیشتر": "Show more", "چت خصوصی": "Private chat", "خصوصی": "Private", "سایدبار": "Sidebar", "امروز چه کاری برایت انجام دهم؟": "What can I do for you today?", "پیوست": "Attach", "بپرس، تصویر بساز، یا هر چیزی که می‌خواهی...": "Ask, create an image, or anything you like...", "دیکته": "Dictate", "یک تصویر بساز از": "Create an image of", "ساخت تصویر": "Create image", "در وب جستجو کن برای": "Search the web for", "جستجوی وب": "Web search", "یک ارائه درباره": "A presentation about", "طراحی ارائه": "Design a presentation", "پیامت را به این Bot بنویس...": "Message this Bot...", "آپلود فایل": "Upload file", "همه": "All", "رسانه": "Media", "فایل‌ها": "Files", "جستجو در کتابخانه...": "Search the library...", "شبکه‌ای": "Grid", "جدیدترین": "Newest", "قدیمی‌ترین": "Oldest", "بر اساس نام": "By name", "پروژه جدید": "New project", "گفتگوها، فایل‌ها و دستورالعمل‌های مرتبط را یک‌جا نگه دار": "Keep related chats, files and instructions together", "بازگشت": "Back", "افزودن Zuzo Bot": "Add Zuzo Bot", "گفتگوی جدید در پروژه": "New chat in project", "حذف پروژه": "Delete project", "تاریخچه": "History", "جستجوی گفتگوها...": "Search chats...", "همکارهای همیشه‌فعال هوش مصنوعی. هر Bot نام کاربری و رمز اختصاصی خودش را دارد و ایجنت‌ها می‌توانند با آن وارد صفحه چت اختصاصی‌اش شوند.": "Always-on AI teammates. Each Bot has its own username and password that agents use to sign in to its chat page.", "ساخت Zuzo Bot": "Create Zuzo Bot", "اتاق گفتگوی گروهی": "Group chat room", "Botهای شما": "Your Bots", "کپی": "Copy", "ذخیره": "Save", "بستن": "Close", "در حال شنیدن...": "Listening...", "طبیعی صحبت کن — Zuzo جواب می‌دهد": "Speak naturally — Zuzo will answer", "پایان گفتگوی صوتی": "End voice chat", "Zuzo بهترین حالت را برای پیام تو انتخاب می‌کند": "Zuzo picks the best mode for your message", "پاسخ‌های سریع": "Quick answers", "استدلال عمیق برای مسائل سخت": "Deep reasoning for hard problems", "ساخت اپ، کد و دیپلوی": "Build apps, write code and deploy", "حافظه مرورگر پر است؛ تغییرات ذخیره نشد": "Browser storage is full; changes were not saved", "انصراف": "Cancel", "محتوا": "Content", "نام": "Name", "درون‌خطی (بدون اتصال)": "Built-in (not connected)", "هنوز Botی ساخته نشده": "No Bots yet", "اتاقی نیست — از اتاق گفتگوی گروهی بساز": "No rooms yet — create one from “Group chat room”", "پروژه‌ای نیست": "No projects", "نمایش کمتر": "Show less", "تغییر نام": "Rename", "کپی کردن گفتگو": "Duplicate chat", "برداشتن سنجاق": "Unpin", "سنجاق کردن": "Pin", "انتقال به پروژه دیگر (فعلی": "Move to another project (current", "افزودن به پروژه": "Add to project", "حذف گفتگو": "Delete chat", "تغییر نام گفتگو": "Rename chat", "نام تغییر کرد": "Renamed", "کپی)": "copy)", "کپی شد": "Copied", "سنجاق شد": "Pinned", "سنجاق برداشته شد": "Unpinned", "حذف گفتگو؟": "Delete chat?", "برای همیشه حذف می‌شود. این عمل قابل بازگشت نیست.": "will be permanently deleted. This cannot be undone.", "حذف": "Delete", "گفتگو حذف شد": "Chat deleted", "ویرایش توضیحات": "Edit description", "مدیریت Zuzo Botهای عضو": "Manage member Bots", "تغییر نام پروژه": "Rename project", "حذف پروژه؟": "Delete project?", "حذف می‌شود. گفتگوهای داخل آن در تاریخچه باقی می‌مانند.": "will be deleted. Its chats stay in History.", "پروژه حذف شد": "Project deleted", "باز کردن چت": "Open chat", "مشاهده اطلاعات ورود ایجنت": "View agent sign-in details", "اتصال به پروژه": "Connect to project", "ویرایش Bot": "Edit Bot", "حذف Bot": "Delete Bot", "حذف Zuzo Bot؟": "Delete Zuzo Bot?", "و همه پیام‌ها و تنظیماتش برای همیشه حذف می‌شود. ایجنت‌ها دیگر نمی‌توانند با اطلاعات ورود این Bot وارد شوند.": "and all its messages and settings will be permanently deleted. Agents will no longer be able to sign in.", "Bot حذف شد": "Bot deleted", "باز کردن اتاق": "Open room", "تغییر نام اتاق": "Rename room", "مدیریت Botهای عضو": "Manage member Bots", "خالی کردن پیام‌ها": "Clear messages", "حذف اتاق": "Delete room", "خالی کردن پیام‌ها؟": "Clear messages?", "همه پیام‌های این اتاق حذف می‌شوند.": "All messages in this room will be deleted.", "خالی کردن": "Clear", "پیام‌ها خالی شد": "Messages cleared", "حذف اتاق؟": "Delete room?", "اتاق": "Room", "حذف می‌شود. Botهای عضو حذف نمی‌شوند.": "will be deleted. Member Bots are kept.", "اتاق حذف شد": "Room deleted", "اول یک پروژه بساز": "Create a project first", "خروج از پروژه فعلی": "Remove from current project", "به پروژه اضافه شد": "Added to project", "از پروژه خارج شد": "Removed from project", "اتصال": "Connect", "به پروژه‌ها": "to projects", "Botهای متصل، محتوای پروژه (توضیحات و فایل‌ها) را می‌بینند و در گفتگوی پروژه شرکت می‌کنند.": "Connected Bots see the project’s description and files and join its chats.", "به پروژه وصل شد": "Connected to project", "از پروژه جدا شد": "Disconnected from project", "Zuzo Botهای عضو پروژه": "Member Bots of project", "هنوز Botی نساخته‌ای. اول از بخش Zuzo Bot یک Bot بساز.": "You have no Bots yet. Create one in Zuzo Bot first.", "Bot به پروژه اضافه شد": "Bot added to project", "Bot از پروژه حذف شد": "Bot removed from project", "Botهای عضو": "Member Bots", "اول یک Bot بساز تا بتوانی به اتاق اضافه‌اش کنی.": "Create a Bot first so you can add it to the room.", "Bot از اتاق خارج شد": "Bot left the room", "Bot به اتاق اضافه شد": "Bot added to the room", "اطلاعات ورود ایجنت —": "Agent sign-in details —", "هر ایجنت با این نام کاربری و رمز، از صفحه لاگین وارد": "Each agent uses this username and password on the sign-in page to reach", "فقط صفحه چت همین Bot": "only this Bot’s chat", "می‌شود": ".", "آدرس ورود": "Sign-in address", "راهنمای ایجنت: آدرس بالا را باز کن، نام کاربری و رمز را وارد کن؛ بعد از ورود فقط همین چت در دسترس است.": "For agents: open the address above and enter the username and password. Only this chat is available afterwards.", "تغییر رمز": "Change password", "کپی اطلاعات": "Copy details", "اطلاعات کپی شد": "Details copied", "تغییر رمز Bot": "Change Bot password", "رمز جدید برای ورود ایجنت‌ها به این Bot": "New password for agents signing in to this Bot", "رمز Bot تغییر کرد": "Bot password changed", "فکر کرد": "Thought", "گفتگوی خصوصی — در تاریخچه ذخیره نمی‌شود": "Private chat — not saved to history", "گفتگو در پروژه": "Chat in project", "پاسخ نامعتبر از سرور": "Invalid response from server", "زمینه پروژه": "Project context", "⚠️ خطا در ارتباط با": "⚠️ Could not reach", "این نسخه دمو است. برای پاسخ واقعی، از تنظیمات ← چت یک پرووایدر اضافه و از کنار کادر پیام انتخاب کن.": "This is a demo. For real answers, add a provider in Settings → Chat and pick it next to the message box.", "بدون توضیح": "No description", "هنوز Botی نیست": "No Bots yet", "اولین Zuzo Bot خودت را بساز؛ برایش نام کاربری و رمز تعیین می‌کنی تا ایجنت‌ها با آن وارد چتش شوند.": "Create your first Zuzo Bot and give it a username and password so agents can sign in.", "اتاق گفتگوی گروهی — پیام‌های تو برای همه عضوها می‌رود": "Group room — your messages go to every member", "افزودن Bot": "Add Bot", "گزینه‌ها": "Options", "افزودن Bot به اتاق": "Add Bot to room", "اتاق خالی است — پیامی بنویس تا Botها جواب بدهند": "The room is empty — write something and the Bots will answer", "سلام! پیامی بنویس تا شروع کنیم": "Hi! Send a message to get started", "در حال فکر…": "Thinking…", "پیامت را دریافت کردم. برای پاسخ واقعی، صاحب حساب باید از تنظیمات ← چت یک پرووایدر اضافه کند.": "I got your message. For real answers, the account owner needs to add a provider in Settings → Chat.", "وظیفه تو": "Your role", "نام تو": "Your name", "است و در اتاق گروهی هستی؛ مختصر جواب بده.": "and you are in a group room; answer briefly.", "اول یک Bot به اتاق اضافه کن": "Add a Bot to the room first", "آرام": "Calm", "شاد": "Happy", "شوخ": "Playful", "مهربان": "Kind", "پرانرژی": "Energetic", "کنجکاو": "Curious", "فکور": "Thoughtful", "خواب‌آلود": "Sleepy", "مدل داخلی دمو": "Built-in demo model", "به Botت جان بده": "Bring your Bot to life", "با یک نام شروع کن؛ زیر کاراکتر نمایش داده می‌شود.": "Start with a name; it appears under the character.", "مثلاً نوا، راهنما، دستیار...": "e.g. Nova, Guide, Helper...", "شخصیت را انتخاب کن": "Choose a personality", "هر چهره‌ای اشاره‌گر تو را دنبال می‌کند.": "Every face follows your pointer.", "رنگ کاراکتر": "Character color", "در چت، داک و منوی Botها استفاده می‌شود.": "Used in chat, the dock and Bot menus.", "رنگ": "Color", "رنگ دلخواه": "Custom color", "وظیفه Bot": "Bot’s job", "توضیح بده این Bot چه کاری باید انجام دهد.": "Describe what this Bot should do.", "مثلاً: جلسه‌هایم را سازماندهی می‌کند و گزارش‌ها را خلاصه می‌کند": "e.g. organizes my meetings and summarizes reports", "ورود ایجنت‌ها": "Agent sign-in", "نام کاربری و رمز این Bot را بساز؛ ایجنت‌ها با این اطلاعات فقط به چت همین Bot وارد می‌شوند.": "Create a username and password; agents use them to reach only this Bot’s chat.", "فقط حروف انگلیسی، عدد و _ (حداقل ۳ حرف)؛ نباید تکراری باشد.": "Only English letters, digits and _ (at least 3); must be unique.", "رمز باید حداقل ۴ نویسه باشد.": "Password needs at least 4 characters.", "مدل پاسخ‌دهی": "Response model", "کدام پرووایدر برای این Bot جواب بدهد؟ (بعداً هم قابل تغییر است)": "Which provider answers for this Bot? (You can change it later)", "هنوز پرووایدری نساخته‌ای — از تنظیمات → چت → پرووایدرها اضافه کن.": "No providers yet — add one in Settings → Chat → Providers.", "از": "of", "قبلی": "Previous", "بعدی": "Next", "ساخت Bot": "Create Bot", "این نام کاربری قبلاً توسط Bot دیگری گرفته شده.": "Another Bot already uses this username.", "Bot ویرایش شد": "Bot updated", "Bot ساخته شد — ایجنت‌ها می‌توانند با": "Bot created — agents can sign in as", "وارد شوند": "now", "اول حداقل یک Zuzo Bot بساز": "Create at least one Zuzo Bot first", "چند Zuzo Bot را در یک اتاق مشترک بگذار تا با هم روی موضوع کار کنند.": "Put several Zuzo Bots in one room to work on a topic together.", "نام اتاق": "Room name", "مثلاً جلسه طراحی محصول": "e.g. Product design meeting", "حداقل یک Bot انتخاب کن": "Select at least one Bot", "اتاق ساخته شد": "Room created", "هنوز پروژه‌ای نیست": "No projects yet", "پروژه‌ها گفتگوها، فایل‌ها و Botهای مرتبط را یک‌جا نگه می‌دارند.": "Projects keep related chats, files and Bots together.", "گفتگو": "chats", "حذف می‌شود. گفتگوها در تاریخچه می‌مانند.": "will be deleted. Its chats stay in History.", "مثلاً موسیقی هوش مصنوعی من": "e.g. My AI music", "توضیحات": "Description", "این پروژه درباره چیست؟": "What is this project about?", "آیکن": "Icon", "افزودن Zuzo Bot به پروژه (اختیاری)": "Add Zuzo Bots to the project (optional)", "هنوز Botی نساخته‌ای": "You have no Bots yet", "ساخت پروژه": "Create project", "پروژه ساخته شد": "Project created", "درباره پروژه": "About the project", "بدون توضیح — از منوی سایدبار توضیحات را ویرایش کن.": "No description — edit it from the sidebar menu.", "Zuzo Botهای عضو": "Member Zuzo Bots", "حذف از پروژه": "Remove from project", "این Botها محتوای پروژه را می‌بینند و در گفتگوی اتاق مشترک پروژه شرکت می‌کنند.": "These Bots see the project content and join its shared room.", "گفتگوهای پروژه": "Project chats", "خروج از پروژه": "Remove from project", "هنوز گفتگویی در این پروژه نیست. با گفتگوی جدید در پروژه شروع کن؛ توضیحات پروژه به مدل داده می‌شود.": "No chats in this project yet. Start with “New chat in project”; the project description is shared with the model.", "اتاق گفتگوی پروژه": "Project room", "یک اتاق مشترک از همه Botهای عضو بساز تا با هم در این پروژه صحبت کنند.": "Create a shared room with all member Bots to talk about this project.", "ساخت اتاق از عضوها": "Create room from members", "گفتگو از پروژه خارج شد": "Chat removed from project", "اول یک Bot به پروژه اضافه کن": "Add a Bot to the project first", "اتاق پروژه ساخته شد": "Project room created", "ورود به‌عنوان": "Signed in as", "— فقط چت این Bot": "— this Bot’s chat only", "سلام، من": "Hi, I’m", "هستم": ".", "پیامت را بنویس؛ مختصر و ساختارمند جواب می‌دهم.": "Send a message; I’ll answer briefly and clearly.", "این صفحه برای ایجنت‌ها بهینه شده است)": "This page is optimized for agents)", "وضعیت را خلاصه کن": "Summarize the status", "خلاصه وضعیت": "Status summary", "وظیفه بعدی را پیشنهاد بده": "Suggest the next task", "وظیفه بعدی": "Next task", "عمومی": "General", "ظاهر": "Appearance", "حالت روشن یا تاریک": "Light or dark mode", "زبان": "Language", "زبان رابط کاربری": "Interface language", "افکت صوتی": "Sound effect", "پخش صدا وقتی پاسخ آماده شد": "Play a sound when a reply is ready", "چت": "Chat", "اسکرول خودکار": "Auto-scroll", "دنبال کردن پیام‌های جدید": "Follow new messages", "پرووایدرها": "Providers", "مدل پیش‌فرض چت‌های جدید": "Default model for new chats", "از منوی کنار جعبه پیام هم قابل تغییر است": "Also changeable next to the message box", "داده‌ها": "Data", "فضای ذخیره فایل‌ها": "File storage", "مدیریت گفتگوها": "Manage chats", "بازبینی یا حذف گفتگوها": "Review or delete chats", "پاک کردن همه داده‌ها": "Erase all data", "بازنشانی کامل برنامه": "Reset the whole app", "درباره": "About", "یادداشت‌های نسخه": "Release notes", "چه چیزهایی تازه است": "What’s new", "خروج از حساب": "Sign out", "خارج شدن از این دستگاه": "Sign out of this device", "پرووایدری نیست. یک پرووایدر سفارشی (OpenAI / OpenRouter / Ollama یا هر سرویس سازگار) اضافه کن تا چت و Botها از آن مدل استفاده کنند.": "No providers. Add a custom one (OpenAI / OpenRouter / Ollama or any compatible service) for chats and Bots.", "فعال": "Active", "کلید": "Key", "· مدل پیش‌فرض چت": "· default chat model", "بله": "Yes", "خیر": "No", "ویرایش": "Edit", "حذف پرووایدر؟": "Delete provider?", "حذف می‌شود. چت‌ها و Botهایی که از آن استفاده می‌کنند به مدل دمو برمی‌گردند.": "will be deleted. Chats and Bots using it fall back to the demo model.", "پرووایدر حذف شد": "Provider deleted", "Ollama (لوکال)": "Ollama (local)", "ویرایش پرووایدر": "Edit provider", "پرووایدر سفارشی جدید": "New custom provider", "هر سرویس سازگار با OpenAI (Chat Completions) پشتیبانی می‌شود.": "Any OpenAI-compatible service (Chat Completions) is supported.", "نام پرووایدر": "Provider name", "مثلاً OpenAI شخصی": "e.g. My OpenAI", "کلید API": "API key", "نام مدل": "Model name", "دستور سیستمی (اختیاری)": "System prompt (optional)", "مثلاً: همیشه فارسی و خلاصه جواب بده": "e.g. Always answer briefly", "تست اتصال": "Test connection", "افزودن": "Add", "پرووایدر بدون نام": "Unnamed provider", "Base URL را وارد کن": "Enter the Base URL", "در حال تست...": "Testing...", "اتصال موفق بود ✓": "Connection successful ✓", "خطا": "Error", "Base URL و نام مدل لازم است": "Base URL and model name are required", "پرووایدر ذخیره شد": "Provider saved", "پرووایدر اضافه شد": "Provider added", "پرووایدرهای مدل (Custom Providers)": "Model providers (Custom Providers)", "پرووایدر سفارشی اضافه کن تا چت‌ها و Zuzo Botها از مدل‌های آن استفاده کنند": "Add a custom provider so chats and Zuzo Bots can use its models", "افزودن پرووایدر": "Add provider", "داخلی": "Built-in", "مگابایت از حدود ۱۰ مگابایت حافظه مرورگر": "MB of about 10 MB browser storage", "تاریک": "Dark", "روشن": "Light", "مدل پیش‌فرض ذخیره شد": "Default model saved", "پاک کردن همه داده‌ها؟": "Erase all data?", "همه گفتگوها، پروژه‌ها، Botها، اتاق‌ها و پرووایدرها حذف می‌شوند و برنامه بازنشانی می‌شود.": "All chats, projects, Bots, rooms and providers will be deleted.", "پاک کردن": "Erase", "همه داده‌ها پاک شد": "All data erased", "خروج از حساب؟": "Sign out?", "از Zuzo روی این دستگاه خارج می‌شوی.": "You will be signed out of Zuzo on this device.", "نسخه ۳": "Version 3", "• صفحه لاگین با حساب admin/admin و ورود اختصاصی ایجنت‌ها به Zuzo Botها": "• admin/admin sign-in and dedicated agent sign-in for Zuzo Bots", "• پرووایدر سفارشی در تنظیمات → چت؛ قابل استفاده در چت‌ها، پروژه‌ها و Botها": "• Custom providers in Settings → Chat for chats, projects and Bots", "• ساخت پروژه با دکمه + کنار سایدبار؛ اتصال تکی یا گروهی Botها به پروژه‌ها و اتاق مشترک": "• Create projects with the sidebar + button; connect Bots and shared rooms", "• حذف کامل گفتگوها، پروژه‌ها، Botها و اتاق‌ها از منوهای کنار هر آیتم": "• Delete chats, projects, Bots and rooms from each item’s menu", "مدل": "Model", "حالت‌های داخلی": "Built-in modes", "پرووایدرهای سفارشی": "Custom providers", "مدیریت پرووایدرها": "Manage providers", "افزودن به گفتگو": "Add to chat", "PDF، DOCX، تصویر، CSV...": "PDF, DOCX, image, CSV...", "شروع در پروژه": "Start in a project", "گفتگوی جدید داخل یک پروژه": "New chat inside a project", "فایل‌های من": "My files", "مرور فایل‌های آپلودشده": "Browse uploaded files", "شروع گفتگو در پروژه": "Start a chat in a project", "گفتگوی جدید در": "The new chat will be created in", "ساخته می‌شود": ".", "گفتگویی پیدا نشد": "No chats found", "برای همیشه حذف می‌شود.": "will be permanently deleted.", "لیستی": "List", "چیزی اینجا نیست": "Nothing here", "فایل‌های آپلودشده اینجا نمایش داده می‌شوند.": "Uploaded files appear here.", "حذف فایل؟": "Delete file?", "حذف می‌شود.": "will be deleted.", "حذف شد": "Deleted", "چت خصوصی روشن شد": "Private chat on", "چت خصوصی خاموش شد": "Private chat off", "تا رسیدن پاسخ صبر کن": "Wait for the reply", "فایل پیوست": "Attached file", "نام فایل پیوست شد": "File name attached", "جستجو در گفتگوها...": "Search chats...", "موردی پیدا نشد": "No results", "نام کاربری یا رمز عبور اشتباه است": "Wrong username or password", "دیکته در این مرورگر پشتیبانی نمی‌شود": "Dictation is not supported in this browser", "فایل آپلود شد": "files uploaded", "تصویر کپی شد": "Image copied", "مرورگر اجازه کپی تصویر را نداد": "The browser blocked copying the image", "گفتگوی صوتی تمام شد": "Voice chat ended", "ورود ایجنت به Bot": "Agent sign-in to Bot", "حالت روشن": "Light mode", "حالت تاریک": "Dark mode", "گیگابایت": "GB"};
const isEn=()=>S?.settings.lang==='English', LOC=()=>isEn()?'en-US':'fa-IR';
let RXS=[];
function rebuildEn(){ RXS=Object.keys(EN).sort((a,b)=>b.length-a.length).map(k=>[k,new RegExp('(?<![ء-ی])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![ء-ی\u200c])','g')]); }
rebuildEn();
/* Extra dictionaries (i18n-en.js / features) register themselves here. */
function addEn(dict){
  Object.assign(EN, dict || {}); rebuildEn();
  if(isEn()){ try{ trNode(document.body); }catch(e){} }
}
/* Translate every known phrase inside a string, leave unknown parts untouched.
   Never drop the whole string because one word is missing from the dictionary. */
function tr(s){
  if(!isEn()||!/[ء-ی]/.test(s)) return s;
  const str=String(s), k0=str.trim();
  if(k0 && EN[k0]!==undefined) return str.replace(k0,()=>EN[k0]);
  let o=str.replace(/“([^”]*)”/g,'«$1»');
  for(const [k,r] of RXS) if(o.includes(k)) o=o.replace(r,()=>EN[k]);
  return o.replace(/«([^»]*)»/g,'“$1”').replace(/،/g,', ');
}
const SKIP='.bub,script,style,.nm,.mp-n,.bn,.list-row .n,#pd-title,#bh-name>span,#chat-title-btn,#ag-name,[data-set-sel],.zz-keep,.zz-live-line-t';
function trNode(n){
  if(n.nodeType===3){ if(!n.parentElement?.closest(SKIP)){ const v=tr(n.data); if(v!==n.data) n.data=v; } return; }
  if(n.nodeType!==1) return;
  for(const a of ['placeholder','title','aria-label','data-fill']){ const o=n.getAttribute(a); if(o){ const v=tr(o); if(v!==o) n.setAttribute(a,v); } }
  if(!n.matches(SKIP)) n.childNodes.forEach(trNode);
}
function startI18n(){
  if(!isEn()) return; const h=document.documentElement; h.dir='ltr'; h.lang='en'; trNode(document.body);
  if(window.__zzI18nObs) return;
  window.__zzI18nObs = new MutationObserver(ms=>ms.forEach(m=>{
    if(m.type==='childList') m.addedNodes.forEach(trNode);
    else trNode(m.target);
  }));
  window.__zzI18nObs.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label','data-fill']});
}
const ZZ_SOUNDS = {
  reply: [[880, 0], [1174.66, 0.11], [1567.98, 0.22]],
  done: [[784, 0], [1046.5, 0.12], [1318.5, 0.24]],
  success: [[523.25, 0], [659.25, 0.1], [783.99, 0.2], [1046.5, 0.3]],
  send: [[660, 0], [880, 0.08]],
  notify: [[987.77, 0], [1318.5, 0.12]],
  warning: [[440, 0], [440, 0.18]],
  error: [[220, 0], [174.61, 0.16]],
  approval: [[698.46, 0], [880, 0.12], [698.46, 0.24]],
};
function beep(force, kind){
  if(typeof force === 'string'){ kind = force; force = false; }
  if(!force && (!S || !S.settings || !S.settings.sound)) return;
  try{
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    const a = new AC(); const now = a.currentTime;
    const notes = ZZ_SOUNDS[kind] || ZZ_SOUNDS.reply;
    const master = a.createGain(); master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    master.connect(a.destination);
    notes.forEach(([freq, t]) => {
      const o = a.createOscillator(); const g = a.createGain();
      o.type = kind === 'error' ? 'sawtooth' : ((kind === 'notify' || kind === 'approval') ? 'triangle' : 'sine');
      o.frequency.setValueAtTime(freq, now + t);
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.exponentialRampToValueAtTime(0.55, now + t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.62);
      o.connect(g).connect(master); o.start(now + t); o.stop(now + t + 0.68);
    });
    setTimeout(() => { try { a.close(); } catch(e){} }, 1400);
  }catch(e){}
}
window.zzPlaySound = beep;
function modelName(id){ const m=MODES.find(x=>x.id===id); if(m) return m.name; const p=getProvider(id); return p ? (p.name+(p.model?' · '+p.model:'')) : 'Fast'; }
function deleteProject(id){ S.projects=S.projects.filter(p=>p.id!==id); S.chats.forEach(c=>{ if(c.projectId===id) c.projectId=null; }); S.rooms=S.rooms.filter(r=>r.projectId!==id); S.bots.forEach(b=>b.projects=(b.projects||[]).filter(x=>x!==id)); if(S.activeProjectId===id) S.activeProjectId=null; if(S.pendingProject===id) S.pendingProject=null; }

/* ---------- toast ---------- */
function toast(msg){
  const t = document.createElement('div');
  t.className='toast'; t.textContent=msg;
  $('#toasts').appendChild(t);
  setTimeout(()=>{ t.classList.add('out'); setTimeout(()=>t.remove(),300); }, 2600);
}

/* ---------- modal ---------- */
function openModal(html, onOpen){
  const m = $('#modal');
  if(m.dataset.approvalId){
    const id = m.dataset.approvalId; m.removeAttribute('data-approval-id'); m.removeAttribute('data-approval-run');
    try{ if(window.zuzo && window.zuzo.approvalResult) window.zuzo.approvalResult(id, false); }catch(e){}
  }
  m.innerHTML = html;
  $('#overlay').classList.add('show');
  if(onOpen) onOpen(m);
}
function closeModal(){
  const m = $('#modal');
  if(m && m.dataset.approvalId){
    const id = m.dataset.approvalId; m.removeAttribute('data-approval-id'); m.removeAttribute('data-approval-run');
    try{ if(window.zuzo && window.zuzo.approvalResult) window.zuzo.approvalResult(id, false); }catch(e){}
  }
  $('#overlay').classList.remove('show');
}
$('#overlay')?.addEventListener('click', e=>{ if(e.target.id==='overlay') closeModal(); });

function confirmModal(title, body, okLabel, onOk, danger=true){
  openModal(`
    <div style="padding:24px 24px 8px;text-align:center">
      <div class="confirm-ic">${danger?IC.trash:IC.gear}</div>
      <h3 style="font-size:16.5px">${esc(title)}</h3>
      <p style="color:var(--text-2);font-size:13.5px;margin-top:10px;line-height:1.7">${body}</p>
    </div>
    <div class="m-ft" style="justify-content:center">
      <button class="btn ghost" id="cm-cancel">انصراف</button>
      <button class="btn ${danger?'danger':'primary'}" id="cm-ok" ${danger?'style="background:var(--danger);color:#fff;border-color:transparent"':''}>${esc(okLabel)}</button>
    </div>`, m=>{
    $('#cm-cancel',m).onclick = closeModal;
    $('#cm-ok',m).onclick = ()=>{ closeModal(); onOk(); };
  });
}
function promptModal(title, {value='', placeholder='', ok='ذخیره', textarea=false, hint=''}, onOk){
  openModal(`
    <div class="m-hd"><h3>${esc(title)}</h3><button class="sb-icon" id="pm-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd">
      <label class="fld">${textarea?'محتوا':'نام'}</label>
      ${textarea?`<textarea class="inp" id="pm-inp" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
                :`<input class="inp" id="pm-inp" value="${esc(value)}" placeholder="${esc(placeholder)}">`}
      ${hint?`<div style="font-size:11.5px;color:var(--text-3);margin-top:7px">${esc(hint)}</div>`:''}
    </div>
    <div class="m-ft">
      <button class="btn ghost" id="pm-cancel">انصراف</button>
      <button class="btn primary" id="pm-ok">${esc(ok)}</button>
    </div>`, m=>{
    const inp = $('#pm-inp',m);
    inp.focus(); if(!textarea) inp.select();
    const submit = ()=>{ const v = inp.value.trim(); if(!v){ inp.focus(); return; } closeModal(); onOk(v); };
    $('#pm-x',m).onclick=closeModal; $('#pm-cancel',m).onclick=closeModal; $('#pm-ok',m).onclick=submit;
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter' && !textarea) submit(); });
  });
}

/* ---------- menu system ---------- */
let openMenuEl = null, menuOpenedAt = 0;
function closeMenus(){
  $$('.menu.open').forEach(m=>m.classList.remove('open'));
  openMenuEl = null;
  $$('.menu-open').forEach(el=>el.classList.remove('menu-open'));
}
function showMenu(menuEl, anchor, opts={}){
  closeMenus();
  menuEl.classList.add('open');
  const r = anchor ? anchor.getBoundingClientRect() : {left:opts.point?.x||0, right:opts.point?.x||0, top:opts.point?.y||0, bottom:opts.point?.y||0};
  const mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
  let x = opts.align==='left' ? r.left : (opts.align==='right' ? Math.max(10, r.right - mw) : r.left);
  if(opts.align==='center') x = r.left + (r.width - mw)/2;
  let y = r.bottom + 6;
  if(opts.point){ x = opts.point.x; y = opts.point.y; }
  if(y + mh > innerHeight - 10) y = Math.max(10, (anchor?r.top:opts.point.y) - mh - 6);
  if(x + mw > innerWidth - 10) x = innerWidth - mw - 10;
  if(x < 10) x = 10;
  menuEl.style.left = x+'px'; menuEl.style.top = y+'px';
  openMenuEl = menuEl;
  menuOpenedAt = Date.now();
}
document.addEventListener('click', e=>{
  if(Date.now() - menuOpenedAt < 80) return;
  if(openMenuEl && !openMenuEl.contains(e.target)) closeMenus();
});
document.addEventListener('keydown', e=>{
  if(e.key==='Escape'){
    closeMenus(); closeModal();
    $('#imgviewer')?.classList.remove('show');
    $('#voice')?.classList.remove('show');
  }
});
function miHTML(icon, label, opts={}){
  return `<button class="mi ${opts.danger?'danger':''}" data-act="${opts.act||''}">
    ${icon}<span class="wrap">${esc(label)}${opts.sub?`<div class="sub">${esc(opts.sub)}</div>`:''}</span>
    ${opts.chk?'<span class="chk">'+IC.check+'</span>':''}
  </button>`;
}

/* ---------- navigation ---------- */
const PAGES = ['home','chat','botchat','live','mouse','vision','library','projects','project','history','settings','bots'];
function go(page){
  closeMenus();
  PAGES.forEach(p=>{ const el = $('#page-'+p); if(el) el.classList.toggle('active', p===page); });
  document.body.dataset.page = page;
  const tb = $('#chat-title-btn');
  const chat = currentChat();
  if(page==='chat' && chat){ tb.style.display='inline-flex'; tb.textContent = chat.title; }
  else tb.style.display='none';
  $('#home-model-name').textContent=modelName(S.settings.defaultProvider||S.mode);
  $('#chat-model-name').textContent=modelName(chat?.provider||S.settings.defaultProvider||S.mode);
  const navMap={library:'nav-library',live:'nav-live',mouse:'nav-mouse',vision:'nav-vision'};
  Object.entries(navMap).forEach(([p,id])=>{ const el=$('#'+id); if(el) el.classList.toggle('active', p===page); });
  const nc=$('#new-chat-btn'); if(nc) nc.classList.toggle('active', page==='home'||page==='chat');
  renderSidebar(); closeMobileSidebar();
}

/* ================================================================
   GROK v3 — SIDEBAR, CONTEXT MENUS, CHAT ENGINE + PROVIDERS
================================================================ */
const CHAT_PREVIEW = 5;

/* ---------- provider helpers ---------- */
function getProvider(id){ return S.providers.find(p=>p.id===id); }
function providerName(id){
  const p = getProvider(id); if(!p) return 'درون‌خطی (بدون اتصال)';
  const n = MODES.find(m=>m.id===id); if(n) return n.name; // built-in mode
  return p.name + (p.model ? ' · ' + p.model : '');
}
function isCustomProvider(id){ return !!getProvider(id); }

/* ---------- sidebar render ---------- */
const face=(c,z)=>`<svg width="${z}" height="${z}" viewBox="-100 -100 200 200" style="flex:none"><circle r="100" fill="${esc(c)}"/><g fill="#171514"><rect x="-1" y="-58" width="26" height="53" rx="13" transform="rotate(-30 12 -31)"/><rect x="52" y="-76" width="17" height="53" rx="8.5" transform="rotate(-30 60 -50)"/></g></svg>`;
const bud=(b,z,mood)=>`<agent-buddy color="${esc(b.color)}" mood="${esc(mood||b.mood||'idle')}" style="width:${z}px;flex:none"></agent-buddy>`;

function renderSidebar(){
  // bots
  const bl = $('#bot-list');
  bl.innerHTML = S.bots.length ? '' : `<div style="padding:2px 14px 6px;color:var(--text-3);font-size:12.5px">هنوز Botی ساخته نشده</div>`;
  S.bots.forEach(b=>{
    const row = document.createElement('div');
    row.className='chat-row'+(b.id===S.activeBotId&&document.body.dataset.page==='botchat'?' active':'');
    row.innerHTML = `<span class="mini-ic">${face(b.color,16)}</span><span class="nm">${esc(b.name)}</span><button class="menu-btn" data-bm="${esc(b.id)}">${IC.dots}</button>`;
    row.addEventListener('click', e=>{ if(e.target.closest('[data-bm]')) return; openBot(b.id); });
    row.querySelector('[data-bm]').addEventListener('click', e=>{ e.stopPropagation(); botMenu(e.currentTarget, b); });
    bl.appendChild(row);
  });
  // rooms
  const rl = $('#room-list');
  if(rl){
    rl.innerHTML = S.rooms.length ? '' : `<div style="padding:2px 14px 6px;color:var(--text-3);font-size:12.5px">اتاقی نیست — از اتاق گفتگوی گروهی بساز</div>`;
    S.rooms.forEach(r=>{
      const row = document.createElement('div');
      row.className='chat-row'+(r.id===S.activeBotId&&document.body.dataset.page==='botchat'?' active':'');
      row.innerHTML = `<span class="mini-ic">${IC.users}</span><span class="nm">${esc(r.name)}</span><button class="menu-btn" data-rm="${esc(r.id)}">${IC.dots}</button>`;
      row.addEventListener('click', e=>{ if(e.target.closest('[data-rm]')) return; openRoom(r.id); });
      row.querySelector('[data-rm]').addEventListener('click', e=>{ e.stopPropagation(); roomMenu(e.currentTarget, r); });
      rl.appendChild(row);
    });
  }
  // projects
  const pl = $('#proj-list');
  pl.innerHTML = S.projects.length ? '' : `<div style="padding:2px 14px 6px;color:var(--text-3);font-size:12.5px">پروژه‌ای نیست</div>`;
  S.projects.forEach(p=>{
    const row = document.createElement('div');
    row.className='chat-row'+(p.id===S.activeProjectId&&document.body.dataset.page==='project'?' active':'');
    row.innerHTML = `<span class="mini-ic">${IC[p.emoji]||IC.folder}</span><span class="nm">${esc(p.name)}</span><button class="menu-btn" data-pm="${esc(p.id)}">${IC.dots}</button>`;
    row.addEventListener('click', e=>{ if(e.target.closest('[data-pm]')) return; openProject(p.id); });
    row.querySelector('[data-pm]').addEventListener('click', e=>{ e.stopPropagation(); projectMenu(e.currentTarget, p); });
    pl.appendChild(row);
  });
  // chats
  const list = $('#chat-list');
  const chats = S.chats.filter(c=>!c.priv).sort((a,b)=> (b.pinned?1:0)-(a.pinned?1:0) || b.createdAt-a.createdAt);
  const shown = S.chatsExpanded ? chats : chats.slice(0, CHAT_PREVIEW);
  list.innerHTML = '';
  shown.forEach(c=>{
    const row = document.createElement('div');
    row.className = 'chat-row'+(c.id===S.activeChatId&&document.body.dataset.page==='chat'?' active':'')+(c.pinned?' pinned':'');
    row.innerHTML = `${c.pinned?`<span class="pin-ic">${IC.pin}</span>`:''}<span class="nm" dir="auto">${esc(c.title)}</span><button class="menu-btn" data-cm="${esc(c.id)}">${IC.dots}</button>`;
    row.addEventListener('click', e=>{ if(e.target.closest('[data-cm]')) return; openChat(c.id); });
    row.querySelector('[data-cm]').addEventListener('click', e=>{ e.stopPropagation(); chatMenu(e.currentTarget, c); });
    list.appendChild(row);
  });
  const sm = $('#show-more');
  if(chats.length > CHAT_PREVIEW){
    sm.style.display='block';
    sm.textContent = S.chatsExpanded ? 'نمایش کمتر' : 'نمایش بیشتر';
  } else sm.style.display='none';
  // account
  $('#foot-name').textContent = S.userName;
  $('#foot-av').textContent = (S.userName||'A')[0].toUpperCase();
}

/* ---------- context menus ---------- */
function chatMenu(anchor, chat){
  const m = $('#menu-generic');
  const proj = S.projects.find(p=>p.id===chat.projectId);
  m.innerHTML = `
    ${miHTML(IC.pencil,'تغییر نام')}
    ${miHTML(IC.copy,'کپی کردن گفتگو')}
    ${chat.pinned?miHTML(IC.star,'برداشتن سنجاق'):miHTML(IC.pin,'سنجاق کردن')}
    <div class="sep"></div>
    ${miHTML(IC.folder, proj?('انتقال به پروژه دیگر (فعلی: '+proj.name+')'):'افزودن به پروژه')}
    <div class="sep"></div>
    ${miHTML(IC.trash,'حذف گفتگو',{danger:true})}`;
  showMenu(m, anchor, {align:'left'});
  const a = $$('.mi', m);
  a[0].onclick = ()=>{ closeMenus(); promptModal('تغییر نام گفتگو', {value:chat.title}, v=>{ chat.title=v; save(); renderSidebar(); renderHistory(); if(currentChat()?.id===chat.id) $('#chat-title-btn').textContent=v; toast('نام تغییر کرد'); }); };
  a[1].onclick = ()=>{ closeMenus(); const d=JSON.parse(JSON.stringify(chat)); d.id=uid(); d.title=chat.title+' (کپی)'; d.createdAt=now(); d.pinned=false; S.chats.push(d); save(); renderSidebar(); toast('کپی شد'); };
  a[2].onclick = ()=>{ closeMenus(); chat.pinned=!chat.pinned; save(); renderSidebar(); renderHistory(); toast(chat.pinned?'سنجاق شد':'سنجاق برداشته شد'); };
  a[3].onclick = ()=>{ closeMenus(); moveToProjectModal(chat); };
  a[4].onclick = ()=>{ closeMenus(); confirmModal('حذف گفتگو؟', `«${esc(chat.title)}» برای همیشه حذف می‌شود. این عمل قابل بازگشت نیست.`, 'حذف', ()=>{
      S.chats = S.chats.filter(c=>c.id!==chat.id);
      if(S.activeChatId===chat.id){ S.activeChatId=null; go('home'); }
      save(); renderSidebar(); renderHistory(); toast('گفتگو حذف شد');
    }); };
}
function projectMenu(anchor, proj){
  const m = $('#menu-generic');
  m.innerHTML = `${miHTML(IC.pencil,'تغییر نام')}${miHTML(IC.pencil,'ویرایش توضیحات')}${miHTML(IC.users,'مدیریت Zuzo Botهای عضو')}${miHTML(IC.trash,'حذف پروژه',{danger:true})}`;
  showMenu(m, anchor, {align:'left'});
  const a = $$('.mi', m);
  a[0].onclick = ()=>{ closeMenus(); promptModal('تغییر نام پروژه', {value:proj.name}, v=>{ proj.name=v; save(); renderSidebar(); renderProjectsPage(); if(S.activeProjectId===proj.id) renderProjectPage(); }); };
  a[1].onclick = ()=>{ closeMenus(); promptModal('ویرایش توضیحات', {value:proj.desc, textarea:true}, v=>{ proj.desc=v; save(); renderProjectsPage(); if(S.activeProjectId===proj.id) renderProjectPage(); }); };
  a[2].onclick = ()=>{ closeMenus(); projectBotsModal(proj); };
  a[3].onclick = ()=>{ closeMenus(); confirmModal('حذف پروژه؟', `«${esc(proj.name)}» حذف می‌شود. گفتگوهای داخل آن در تاریخچه باقی می‌مانند.`, 'حذف', ()=>{
      deleteProject(proj.id);
      if(S.activeProjectId===proj.id){ S.activeProjectId=null; go('projects'); }
      save(); renderSidebar(); renderProjectsPage(); toast('پروژه حذف شد');
    }); };
}
function botMenu(anchor, bot, fromRoom){
  const m = $('#menu-generic');
  m.innerHTML = `
    ${miHTML(IC.bot,'باز کردن چت')}
    ${miHTML(IC.key,'مشاهده اطلاعات ورود ایجنت')}
    ${miHTML(IC.folder,'اتصال به پروژه')}
    ${miHTML(IC.pencil,'ویرایش Bot')}
    <div class="sep"></div>
    ${miHTML(IC.trash,'حذف Bot',{danger:true})}`;
  showMenu(m, anchor, {align:'left'});
  const a = $$('.mi', m);
  a[0].onclick = ()=>{ closeMenus(); openBot(bot.id); };
  a[1].onclick = ()=>{ closeMenus(); botCredentialsModal(bot); };
  a[2].onclick = ()=>{ closeMenus(); botProjectsModal(bot); };
  a[3].onclick = ()=>{ closeMenus(); newBotModal(bot); };
  a[4].onclick = ()=>{ closeMenus(); confirmModal('حذف Zuzo Bot؟', `«${esc(bot.name)}» و همه پیام‌ها و تنظیماتش برای همیشه حذف می‌شود. ایجنت‌ها دیگر نمی‌توانند با اطلاعات ورود این Bot وارد شوند.`, 'حذف', ()=>{
      S.bots = S.bots.filter(b=>b.id!==bot.id);
      S.projects.forEach(p=>{ p.bots = (p.bots||[]).filter(id=>id!==bot.id); });
      S.rooms.forEach(r=>{ r.bots = (r.bots||[]).filter(id=>id!==bot.id); });
      if(S.activeBotId===bot.id){ S.activeBotId=null; go('bots'); renderBotsPage(); }
      save(); renderSidebar(); renderBotsPage(); toast('Bot حذف شد');
    }); };
}
function roomMenu(anchor, room){
  const m = $('#menu-generic');
  m.innerHTML = `
    ${miHTML(IC.users,'باز کردن اتاق')}
    ${miHTML(IC.pencil,'تغییر نام اتاق')}
    ${miHTML(IC.bot,'مدیریت Botهای عضو')}
    ${miHTML(IC.trash,'خالی کردن پیام‌ها')}
    <div class="sep"></div>
    ${miHTML(IC.trash,'حذف اتاق',{danger:true})}`;
  showMenu(m, anchor, {align:'left'});
  const a = $$('.mi', m);
  a[0].onclick = ()=>{ closeMenus(); openRoom(room.id); };
  a[1].onclick = ()=>{ closeMenus(); promptModal('تغییر نام اتاق', {value:room.name}, v=>{ room.name=v; save(); renderSidebar(); if(currentRoom()?.id===room.id) renderBotChat(); }); };
  a[2].onclick = ()=>{ closeMenus(); roomBotsModal(room); };
  a[3].onclick = ()=>{ closeMenus(); confirmModal('خالی کردن پیام‌ها؟','همه پیام‌های این اتاق حذف می‌شوند.','خالی کردن',()=>{ room.msgs=[]; save(); if(currentRoom()?.id===room.id) renderBotChat(); toast('پیام‌ها خالی شد'); }); };
  a[4].onclick = ()=>{ closeMenus(); confirmModal('حذف اتاق؟', `اتاق «${esc(room.name)}» حذف می‌شود. Botهای عضو حذف نمی‌شوند.`, 'حذف', ()=>{
      S.rooms = S.rooms.filter(r=>r.id!==room.id);
      if(S.activeBotId===room.id){ S.activeBotId=null; go('bots'); renderBotsPage(); }
      save(); renderSidebar(); toast('اتاق حذف شد');
    }); };
}

/* ---------- modals: move to project / bot projects / room bots ---------- */
function moveToProjectModal(chat){
  if(!S.projects.length){ toast('اول یک پروژه بساز'); return; }
  openModal(`
    <div class="m-hd"><h3>افزودن به پروژه</h3><button class="sb-icon" id="mv-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd" style="display:flex;flex-direction:column;gap:4px">
      ${S.projects.map(p=>`<button class="mi" data-pid="${esc(p.id)}" style="border:1px solid var(--border-soft)"><span style="width:16px;height:16px;display:inline-flex">${IC[p.emoji]||IC.folder}</span><span class="wrap">${esc(p.name)}</span>${chat.projectId===p.id?'<span class="chk">'+IC.check+'</span>':''}</button>`).join('')}
      ${chat.projectId?'<div class="sep"></div>'+miHTML(IC.x,'خروج از پروژه فعلی',{danger:true}):''}
    </div>`, m=>{
    $('#mv-x',m).onclick = closeModal;
    $$('.mi[data-pid]',m).forEach(b=>b.onclick=()=>{ chat.projectId=b.dataset.pid; save(); renderSidebar(); renderHistory(); closeModal(); toast('به پروژه اضافه شد'); });
    const exitB = $('.mi.danger',m);
    if(exitB) exitB.onclick = ()=>{ chat.projectId=null; save(); renderSidebar(); renderHistory(); closeModal(); toast('از پروژه خارج شد'); };
  });
}
function botProjectsModal(bot){
  if(!S.projects.length){ toast('اول یک پروژه بساز'); return; }
  openModal(`
    <div class="m-hd"><h3>اتصال «${esc(bot.name)}» به پروژه‌ها</h3><button class="sb-icon" id="bp-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd" style="display:flex;flex-direction:column;gap:4px">
      <p style="font-size:12.5px;margin-bottom:6px">Botهای متصل، محتوای پروژه (توضیحات و فایل‌ها) را می‌بینند و در گفتگوی پروژه شرکت می‌کنند.</p>
      ${S.projects.map(p=>`<button class="mi" data-pid="${esc(p.id)}" style="border:1px solid var(--border-soft)"><span style="width:16px;height:16px;display:inline-flex">${IC[p.emoji]||IC.folder}</span><span class="wrap">${esc(p.name)}</span>${(bot.projects||[]).includes(p.id)?'<span class="chk">'+IC.check+'</span>':''}</button>`).join('')}
    </div>`, m=>{
    $('#bp-x',m).onclick = closeModal;
    $$('.mi[data-pid]',m).forEach(b=>b.onclick=()=>{
      bot.projects = bot.projects||[];
      const i = bot.projects.indexOf(b.dataset.pid);
      link(bot,S.projects.find(p=>p.id===b.dataset.pid),i<0); toast(i<0?'به پروژه وصل شد':'از پروژه جدا شد');
      save(); closeModal(); renderProjectsPage(); if(S.activeProjectId) renderProjectPage();
    });
  });
}
function projectBotsModal(proj){
  openModal(`
    <div class="m-hd"><h3>Zuzo Botهای عضو پروژه «${esc(proj.name)}»</h3><button class="sb-icon" id="pb-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd" style="display:flex;flex-direction:column;gap:4px">
      ${S.bots.length ? S.bots.map(b=>`<button class="mi" data-bid="${esc(b.id)}" style="border:1px solid var(--border-soft)">${face(b.color,20)}<span class="wrap">${esc(b.name)}</span>${(proj.bots||[]).includes(b.id)?'<span class="chk">'+IC.check+'</span>':''}</button>`).join('')
        : '<p style="color:var(--text-3);font-size:12.5px">هنوز Botی نساخته‌ای. اول از بخش Zuzo Bot یک Bot بساز.</p>'}
    </div>`, m=>{
    $('#pb-x',m).onclick = closeModal;
    $$('.mi[data-bid]',m).forEach(b=>b.onclick=()=>{
      proj.bots = proj.bots||[];
      const i = proj.bots.indexOf(b.dataset.bid);
      link(S.bots.find(x=>x.id===b.dataset.bid),proj,i<0); toast(i<0?'Bot به پروژه اضافه شد':'Bot از پروژه حذف شد');
      save(); closeModal(); renderProjectPage(); renderProjectsPage();
    });
  });
}
function roomBotsModal(room){
  openModal(`
    <div class="m-hd"><h3>Botهای عضو «${esc(room.name)}»</h3><button class="sb-icon" id="rb-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd" style="display:flex;flex-direction:column;gap:4px">
      ${S.bots.length ? S.bots.map(b=>`<button class="mi" data-bid="${esc(b.id)}" style="border:1px solid var(--border-soft)">${face(b.color,20)}<span class="wrap">${esc(b.name)}</span>${(room.bots||[]).includes(b.id)?'<span class="chk">'+IC.check+'</span>':''}</button>`).join('')
        : '<p style="color:var(--text-3);font-size:12.5px">اول یک Bot بساز تا بتوانی به اتاق اضافه‌اش کنی.</p>'}
    </div>`, m=>{
    $('#rb-x',m).onclick = closeModal;
    $$('.mi[data-bid]',m).forEach(b=>b.onclick=()=>{
      room.bots = room.bots||[];
      const i = room.bots.indexOf(b.dataset.bid);
      if(i>=0){ room.bots.splice(i,1); toast('Bot از اتاق خارج شد'); }
      else{ room.bots.push(b.dataset.bid); toast('Bot به اتاق اضافه شد'); }
      save(); closeModal(); if(currentRoom()?.id===room.id) renderBotChat();
    });
  });
}
function botCredentialsModal(bot){
  openModal(`
    <div class="m-hd"><h3>اطلاعات ورود ایجنت — «${esc(bot.name)}»</h3><button class="sb-icon" id="bc-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd">
      <p style="margin-bottom:6px">هر ایجنت با این نام کاربری و رمز، از صفحه لاگین وارد <b>فقط صفحه چت همین Bot</b> می‌شود:</p>
      <label class="fld">نام کاربری</label>
      <input class="inp mono-inp" id="bc-user" readonly value="${esc(bot.username)}">
      <label class="fld">رمز عبور</label>
      <input class="inp mono-inp" id="bc-pass" readonly value="${esc(bot.password)}">
      <label class="fld">آدرس ورود</label>
      <input class="inp mono-inp" id="bc-url" readonly value="${esc(agentLoginUrl(bot))}">
      <p style="font-size:11.5px;color:var(--text-3);margin-top:10px">راهنمای ایجنت: آدرس بالا را باز کن، نام کاربری و رمز را وارد کن؛ بعد از ورود فقط همین چت در دسترس است.</p>
    </div>
    <div class="m-ft">
      <button class="btn ghost" id="bc-re">تغییر رمز</button>
      <button class="btn primary" id="bc-copy">کپی اطلاعات</button>
    </div>`, m=>{
    $('#bc-x',m).onclick=closeModal;
    $('#bc-copy',m).onclick=()=>{ navigator.clipboard?.writeText(`${agentLoginUrl(bot)} | user: ${bot.username} | pass: ${bot.password}`); closeModal(); toast('اطلاعات کپی شد'); };
    $('#bc-re',m).onclick=()=>{
      promptModal('تغییر رمز Bot', {value:bot.password, hint:'رمز جدید برای ورود ایجنت‌ها به این Bot'}, v=>{
        bot.password=v; save(); toast('رمز Bot تغییر کرد'); botCredentialsModal(bot);
      });
    };
  });
}
function agentLoginUrl(bot){
  return location.href.split('#')[0] + '#bot-login/' + encodeURIComponent(bot.username);
}

/* ================================================================
   CHAT ENGINE
================================================================ */
function currentChat(){ return S.chats.find(c=>c.id===S.activeChatId); }
function openChat(id){
  const chat = S.chats.find(c=>c.id===id);
  if(!chat) return;
  S.activeChatId = id;
  S.openTabs = Array.isArray(S.openTabs) ? S.openTabs.filter(x=>S.chats.some(c=>c.id===x)) : [];
  if(!S.openTabs.includes(id)) S.openTabs.push(id);
  if(S.openTabs.length > 12) S.openTabs = S.openTabs.slice(-12);
  save();
  renderSidebar(); renderChat(); go('chat');
  $('#chat-scroll').scrollTop = $('#chat-scroll').scrollHeight;
}
function inlineMd(t){ return esc(t).replace(/(https?:\/\/[^\s<]*[^\s<.,!?)،؛؟])/g,'<a href="$1" target="_blank" rel="noopener" dir="ltr">$1</a>').replace(/`([^`\n]+)`/g,'<code dir="ltr">$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>'); }
function linkify(t){ return String(t??'').split(/```[\w-]*\n?/).map((x,i)=>i%2?`<pre><code>${esc(x)}</code></pre>`:inlineMd(x)).join(''); }
function renderMsg(msg, bot){
  const div = document.createElement('div');
  const isBot = msg.role==='bot';
  div.className = 'msg '+((msg.role==='user')?'user':'grok')+(isBot?' bot-msg':'');
  const avInner = msg.role==='user' ? ((msg.senderName && msg.senderName!==S.userName) ? esc(msg.senderName[0].toUpperCase()) : (window.zzUserAvatarHTML ? window.zzUserAvatarHTML(30) : esc((S.userName||'A')[0].toUpperCase()))) : IC.grokLogo;
  let av = `<div class="avatar"${msg.role==='user'?'':' style="padding:6px"'}>${avInner}</div>`;
  if(isBot && bot) av = `<div class="avatar bare">${face(bot.color,28)}</div>`;
  let inner = '';
  if(msg.role==='user'&&msg.senderName&&msg.senderName!==S.userName) inner+=`<div class="who-tag">${esc(msg.senderName)}</div>`;
  if(msg.who && isBot) inner += `<div class="who-tag">${esc(msg.who)}</div>`;
  if(msg.thinking && msg.thinking.length){
    inner += `<details class="thinking"><summary>${IC.brain}<span>${esc(msg.thinkingLabel||'فکر کرد')}</span></summary><div class="steps">${msg.thinking.map(t=>`<div class="st"><span>${esc(t)}</span></div>`).join('')}</div></details>`;
  }
  inner += `<div class="bub" dir="auto">${linkify(msg.text)}</div>`;
  if(msg.image) inner += `<div class="img-card"><img src="${esc(msg.image)}" alt=""></div>`;
  if(msg.role==='grok' || isBot){
    inner += `<div class="meta">
      <button class="meta-btn" data-copy title="کپی">${IC.copy} کپی</button>
      <button class="meta-btn" data-vote="up">${IC.thumbup}</button>
      <button class="meta-btn" data-vote="down">${IC.thumbdown}</button>
    </div>`;
  }
  div.innerHTML = `${av}<div class="body">${inner}</div>`;
  const cp = div.querySelector('[data-copy]');
  if(cp) cp.onclick = ()=>{ navigator.clipboard?.writeText(msg.text); toast('کپی شد'); };
  const votes=$$('[data-vote]',div), paint=()=>votes.forEach(b=>b.classList.toggle('done',msg.vote===b.dataset.vote));
  votes.forEach(b=>b.onclick=()=>{ msg.vote=msg.vote===b.dataset.vote?null:b.dataset.vote; paint(); save(); }); paint();
  return div;
}
function sysNoteEl(text){
  const d = document.createElement('div');
  d.className='sys-note';
  d.innerHTML = `${IC.users}<span>${esc(text)}</span>`;
  return d;
}
function typingEl(){
  const d = document.createElement('div');
  d.className='msg grok';
  const label = typeof tr === 'function' ? tr('در حال فکر کردن…') : 'در حال فکر کردن…';
  d.innerHTML = `<div class="avatar" style="padding:6px">${IC.grokLogo}</div><div class="body"><div class="zz-status zz-status-typing"><span class="zz-ind zz-ind-think" aria-hidden="true"><b></b><b></b><b></b><b></b></span><span class="zz-status-txt">${esc(label)}</span></div></div>`;
  return d;
}
function renderChat(){
  const chat = currentChat();
  if(!chat){ go('home'); return; }
  const st = $('#chat-stream');
  st.innerHTML = '';
  chat.msgs.forEach(m=> st.appendChild(renderMsg(m)));
  if(busy.has(chat.id)) st.appendChild(typingEl());
  if(S.settings.autoscroll) $('#chat-scroll').scrollTop=$('#chat-scroll').scrollHeight;
  const tb = $('#chat-title-btn'); tb.textContent = chat.title;
  renderChatBanner();
}
function renderChatBanner(){
  const b = $('#chat-ctx-banner');
  const chat = currentChat();
  if(!b || !chat) return;
  const proj = S.projects.find(p=>p.id===chat.projectId);
  if(chat.priv){ b.style.display='flex'; b.innerHTML = `${IC.priv}<span>گفتگوی خصوصی — در تاریخچه ذخیره نمی‌شود</span>`; }
  else if(proj){ b.style.display='flex'; b.innerHTML = `${IC[proj.emoji]||IC.folder}<span>گفتگو در پروژه <b>${esc(proj.name)}</b></span>`; }
  else b.style.display='none';
}

/* ---------- provider calling ---------- */
async function callProvider(provider, messages, opts={}){
  // provider: {id,name,baseUrl,apiKey,model, ...}; messages: [{role:'user'|'assistant'|'system', content}]
  const url = provider.baseUrl.replace(/\/+$/,'') + '/chat/completions';
  const body = {
    model: provider.model || 'gpt-4o-mini',
    messages: (provider.systemPrompt ? [{role:'system', content:provider.systemPrompt}] : []).concat(messages),
    temperature: opts.temperature ?? 0.7,
    stream: false,
  };
  const res = await fetch(url, {
    method:'POST',
    headers:{ 'Content-Type':'application/json', ...(provider.apiKey&&{'Authorization':'Bearer '+provider.apiKey}) },
    body: JSON.stringify(body),
  });
  if(!res.ok){
    let detail=''; try{ detail = (await res.text()).slice(0,180); }catch(e){}
    throw new Error('HTTP '+res.status+(detail?' — '+detail:''));
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if(!text) throw new Error('پاسخ نامعتبر از سرور');
  return { text };
}

/* ---------- send ---------- */
let chatBusy = false;
async function sendChat(text){
  text=(text||'').trim(); if(!text) return;
  let chat=currentChat();
  if(!chat){ chat={id:uid(), title:text.slice(0,40)+(text.length>40?'…':''), pinned:false, projectId:S.pendingProject||null, priv:S.privateMode, createdAt:now(), msgs:[], provider:S.settings.defaultProvider||S.mode}; S.chats.push(chat); S.activeChatId=chat.id; S.pendingProject=null; }
  const id=chat.id; if(busy.has(id)) return;
  chat.msgs.push({role:'user',text}); busy.add(id); save(); renderChat(); go('chat');
  $('#chat-scroll').scrollTop=$('#chat-scroll').scrollHeight;
  const pv=getProvider(chat.provider), pj=S.projects.find(p=>p.id===chat.projectId);
  let out;
  if(pv&&pv.baseUrl){
    try{ const h=chat.msgs.slice(-20).map(m=>({role:m.role==='user'?'user':'assistant',content:m.text})); if(pj?.desc) h.unshift({role:'system',content:'زمینه پروژه: '+pj.desc}); out=(await callProvider(pv,h)).text; }
    catch(e){ out='⚠️ خطا در ارتباط با «'+pv.name+'»: '+e.message; }
  }else{ await new Promise(r=>setTimeout(r,700)); out=tr('این نسخه دمو است. برای پاسخ واقعی، از تنظیمات ← چت یک پرووایدر اضافه و از کنار کادر پیام انتخاب کن.'); }
  busy.delete(id);
  const c=S.chats.find(x=>x.id===id); if(!c) return;
  c.msgs.push({role:'grok',text:out}); save(); beep(false, 'reply'); if(S.activeChatId===id) renderChat();
}

function newChat(){
  S.pendingProject = null; S.activeChatId = null; save();
  renderSidebar();
  const inp = $('#home-input');
  inp.value=''; syncComposer('home');
  go('home');
  setTimeout(()=>inp.focus(), 60);
}

/* ================================================================
   GROK v3 — BOTS, ROOMS, PROJECTS PAGES, AGENT VIEW
================================================================ */

/* ---------- bots page ---------- */
function renderBotsPage(){
  const card=b=>`<div class="bot-card" data-bot="${esc(b.id)}" tabindex="0">
    ${bud(b,90)}<div class="bn"><span>${esc(b.name)}</span><span class="status-dot"></span></div>
    <div class="bd" dir="auto">${esc(b.desc||'بدون توضیح')}</div>
    <div class="chip">${IC.key}<span dir="ltr">${esc(b.username)}</span></div></div>`;
  $('#bot-grid').innerHTML = S.bots.map(card).join('') || '<div class="empty-state" style="grid-column:1/-1">'+IC.bot+'<div class="t">هنوز Botی نیست</div><div class="d">اولین Zuzo Bot خودت را بساز؛ برایش نام کاربری و رمز تعیین می‌کنی تا ایجنت‌ها با آن وارد چتش شوند.</div></div>';
  $$('#bot-grid .bot-card').forEach(el=>{
    const b=S.bots.find(x=>x.id===el.dataset.bot);
    el.onclick=()=>openBot(b.id);
    el.onkeydown=e=>{ if(e.key==='Enter'&&e.target===el) openBot(b.id); };
    el.oncontextmenu=e=>{ e.preventDefault(); botMenu(e.currentTarget,b); };
    const mb=document.createElement('button');
    mb.className='menu-btn'; mb.innerHTML=IC.dots; mb.style.cssText='position:absolute;top:10px;left:10px;display:inline-flex;opacity:0;transition:opacity .15s';
    el.appendChild(mb);
    el.onmouseenter=()=>mb.style.opacity='1'; el.onmouseleave=()=>mb.style.opacity='0';
    mb.onclick=e=>{ e.stopPropagation(); botMenu(mb,b); };
  });
}

/* ---------- bot / room open + render ---------- */
function currentBot(){ return S.bots.find(b=>b.id===S.activeBotId); }
function currentRoom(){ return S.rooms.find(r=>r.id===S.activeBotId); }
function activeCtx(){ return currentRoom() || currentBot(); }
function openBot(id){
  const bot = S.bots.find(b=>b.id===id);
  if(!bot) return;
  S.activeBotId = id; save();
  renderBotChat(); go('botchat');
  $('#bot-scroll').scrollTop = $('#bot-scroll').scrollHeight;
}
function openRoom(id){
  const room = S.rooms.find(r=>r.id===id);
  if(!room) return;
  S.activeBotId = id; save();
  renderBotChat(); go('botchat');
  $('#bot-scroll').scrollTop = $('#bot-scroll').scrollHeight;
}
function renderBotChat(){
  const bot = currentBot(), room = currentRoom();
  if(!bot && !room){ go('bots'); return; }
  const hd = $('#bot-hd');
  if(room){
    const members = (room.bots||[]).map(id=>S.bots.find(b=>b.id===id)).filter(Boolean);
    hd.innerHTML = `<div class="room-hd" style="width:100%">
      <div class="rm-av">${members.length?members.slice(0,4).map(b=>face(b.color,30)).join(''):`<span style="width:30px;height:30px;display:inline-flex;color:var(--text-3)">${IC.users}</span>`}</div>
      <div class="inf"><div class="n">${esc(room.name)}<span class="chip">${members.length} Bot</span></div><div class="s">اتاق گفتگوی گروهی — پیام‌های تو برای همه عضوها می‌رود</div></div>
      <div class="bh-r"><button class="rb" id="rh-add" title="افزودن Bot">${IC.plus}</button><button class="rb" id="rh-menu" title="گزینه‌ها">${IC.dots}</button></div>
    </div>`;
    $('#rh-add').onclick=()=>roomBotsModal(room);
    $('#rh-menu').onclick=e=>{ e.stopPropagation(); roomMenu(e.currentTarget, room); };
  }else{
    hd.innerHTML = `<div class="bh-l"><button class="rb" id="bh-back" title="بازگشت"><svg class="ic" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button></div>
      <div class="bh-c"><div class="bh-disc">${bud(bot,86)}</div><button class="bh-pill" id="bh-name"><span dir="auto">${esc(bot.name)}</span><small id="bh-status"></small></button>
        <div class="bh-ctx">${IC.key}<span dir="ltr">${esc(bot.username)}</span></div></div>
      <div class="bh-r"><button class="rb" id="bh-menu" title="گزینه‌ها">${IC.dots}</button></div>`;
    $('#bh-back').onclick=()=>{ go('bots'); renderBotsPage(); };
    $('#bh-name').onclick=()=>newBotModal(bot);
    $('#bh-menu').onclick=e=>{ e.stopPropagation(); botMenu(e.currentTarget, bot); };
  }
  // dock
  const dock = $('#bot-dock');
  if(room){
    dock.innerHTML = `<button class="mem-add" id="dock-add">${IC.plus}<span>افزودن Bot به اتاق</span></button>`;
    $('#dock-add').onclick=()=>roomBotsModal(room);
  }else{
    dock.innerHTML=S.bots.length>1?S.bots.map(b=>`<button data-d="${esc(b.id)}" class="${b.id===bot.id?'on':''}" title="${esc(b.name)}">${face(b.color,30)}</button>`).join(''):'';
    $$('[data-d]',dock).forEach(x=>x.onclick=()=>openBot(x.dataset.d));
  }
  renderBotStream();
}
function renderBotStream(){
  const bot=currentBot(), room=currentRoom(), ctx=room||bot; if(!ctx) return;
  const st=$('#bot-stream'), wait=busy.has(ctx.id);
  st.classList.toggle('solo',!room);
  $('#page-botchat').classList.toggle('room',!!room); $('#page-botchat').classList.toggle('empty',!room&&!ctx.msgs?.length); st.innerHTML='';
  if(!ctx.msgs?.length) st.innerHTML=`<div class="bh-empty" dir="auto">${esc(room?'اتاق خالی است — پیامی بنویس تا Botها جواب بدهند':(bot.desc||'سلام! پیامی بنویس تا شروع کنیم'))}</div>`;
  else ctx.msgs.forEach(m=>st.appendChild(m.sys?sysNoteEl(m.sys):renderMsg(m,m.role==='bot'?S.bots.find(x=>x.id===m.botId):null)));
  if(wait) st.appendChild(typingEl());
  renderBotHeaderStatus(wait?'در حال فکر…':'',wait);
  $('#bot-scroll').scrollTop=$('#bot-scroll').scrollHeight;
}
function renderBotHeaderStatus(text, busy){
  const s = $('#bh-status');
  if(s) s.textContent = text||'';
  const d = $('.bh-disc');
  if(d) d.classList.toggle('busy', !!busy);
  const ab = $('#bot-hd agent-buddy');
  if(ab) ab.setAttribute('mood', busy?'think':'idle');
}

/* ---------- bot send (single + room) ---------- */
let botBusy = false;
async function botAnswer(b,ctx,room){
  const pv=getProvider(b.provider)||getProvider(S.settings.defaultProvider);
  if(!pv?.baseUrl){ await new Promise(r=>setTimeout(r,400)); return '⚠️ هنوز پرووایدری برای این Bot تنظیم نشده است. صاحب حساب باید از «تنظیمات ← چت و مدل‌ها» یک پرووایدر اضافه کند یا برای این Bot یک پرووایدر انتخاب کند.'; }
  const pj=S.projects.filter(p=>(b.projects||[]).includes(p.id));
  const sys=[b.desc&&'وظیفه تو: '+b.desc, room&&`نام تو ${b.name} است و در اتاق گروهی هستی؛ مختصر جواب بده.`, pj.length&&'پروژه‌ها: '+pj.map(p=>p.name+' — '+(p.desc||'')).join(' | ')].filter(Boolean).join('\n');
  const h=ctx.msgs.filter(m=>!m.sys).slice(-16).map(m=>({role:m.role==='user'?'user':'assistant',content:room&&m.who?m.who+': '+m.text:m.text}));
  try{ return (await callProvider(pv,sys?[{role:'system',content:sys},...h]:h)).text; }catch(e){ return '⚠️ خطا در ارتباط با «'+pv.name+'»: '+e.message; }
}
function refreshBot(id){ if(AG.bot){ if(AG.bot.id===id) renderAgentChat(); } else if(S.activeBotId===id) renderBotStream(); }
async function sendBotMsg(text,id=S.activeBotId,sender=S.userName){
  const get=()=>S.rooms.find(r=>r.id===id)||S.bots.find(b=>b.id===id);
  const ctx=get(), room=S.rooms.some(r=>r.id===id);
  text=(text||'').trim(); if(!text||!ctx||busy.has(id)) return;
  (ctx.msgs=ctx.msgs||[]).push({role:'user',text,senderName:sender}); busy.add(id); save(); refreshBot(id);
  if(room&&!ctx.bots.length) toast('اول یک Bot به اتاق اضافه کن');
  for(const rid of room?[...ctx.bots]:[id]){
    const b=S.bots.find(x=>x.id===rid); if(!b||!get()) continue;
    const out=await botAnswer(b,get(),room), c=get(); if(!c) break;
    c.msgs.push({role:'bot',text:out,botId:rid,who:b.name}); save(); beep(false, 'reply'); refreshBot(id);
  }
  busy.delete(id); refreshBot(id);
}

/* ---------- new bot wizard (with username/password) ---------- */
function suggestUsername(name){
  const map={'ا':'a','ب':'b','پ':'p','ت':'t','س':'s'};
  return (name||'bot').toLowerCase().replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,c=>map[c]||'').slice(0,16) || 'bot_'+Math.random().toString(36).slice(2,6);
}
function newBotModal(editBot){
  const edit = !!editBot;
  const d = {name:'', mood:'idle', color:'#eb4699', desc:'', username:'', password:'', provider:'', ...(edit?JSON.parse(JSON.stringify(editBot)):{})};
  d.username = d.username || suggestUsername(d.name);
  const colors='#eb4699 #ec6a8b #b4479e #9b51e0 #7b2fd6 #5b6be8 #3355cc #3b82f6 #1f95e0 #29b6d8 #14b8a6 #13806d #2bbf8a #22a455 #6dbf2e #a8c224 #e0a806 #f5b301 #f97316 #c2561f #ef4444 #c23a2b #8b5a32 #9a9a90'.split(' ');
  const moods={idle:'آرام',happy:'شاد',wink:'شوخ',love:'مهربان',excited:'پرانرژی',wow:'کنجکاو',think:'فکور',sleep:'خواب‌آلود'};
  const av=(w,m)=>`<agent-buddy color="${esc(d.color)}" mood="${esc(m)}" style="width:${w}px"></agent-buddy>`;
  const providerOpts = [{id:'',name:'پیش‌فرض برنامه (از تنظیمات ← چت)'}, ...S.providers.map(p=>({id:p.id, name:p.name+(p.model?' · '+p.model:'')}))];
  const steps=[
    ['به Botت جان بده','با یک نام شروع کن؛ زیر کاراکتر نمایش داده می‌شود.',()=>`<input class="inp" id="w-in" dir="auto" maxlength="30" placeholder="مثلاً نوا، راهنما، دستیار..." value="${esc(d.name)}">`],
    ['شخصیت را انتخاب کن','هر چهره‌ای اشاره‌گر تو را دنبال می‌کند.',()=>`<div class="wz-grid">${Object.entries(moods).map(([k,v])=>`<button data-m="${k}" class="${k===d.mood?'sel':''}">${av(58,k)}<span>${v}</span></button>`).join('')}</div>`],
    ['رنگ کاراکتر','در چت، داک و منوی Botها استفاده می‌شود.',()=>`<div class="wz-pv">${av(140,d.mood)}</div><div class="wz-colors">${colors.map(c=>`<button data-c="${c}" style="background:${c}" class="${c===d.color?'sel':''}" aria-label="رنگ"></button>`).join('')}<input type="color" value="${esc(d.color)}" aria-label="رنگ دلخواه"></div>`],
    ['وظیفه Bot','توضیح بده این Bot چه کاری باید انجام دهد.',()=>`<textarea class="inp" id="w-in" dir="auto" rows="3" maxlength="300" placeholder="مثلاً: جلسه‌هایم را سازماندهی می‌کند و گزارش‌ها را خلاصه می‌کند">${esc(d.desc)}</textarea>`],
    ['ورود ایجنت‌ها','نام کاربری و رمز این Bot را بساز؛ ایجنت‌ها با این اطلاعات فقط به چت همین Bot وارد می‌شوند.',()=>`
      <label class="fld">نام کاربری</label><input class="inp mono-inp" id="w-user" dir="ltr" value="${esc(d.username)}" placeholder="username">
      <div class="inp-err" id="w-user-err">فقط حروف انگلیسی، عدد و _ (حداقل ۳ حرف)؛ نباید تکراری باشد.</div>
      <label class="fld">رمز عبور</label>
      <div class="cred-box"><input class="inp mono-inp" id="w-pass" dir="ltr" type="text" value="${esc(d.password)}" placeholder="password"></div>
      <div class="inp-err" id="w-pass-err">رمز باید حداقل ۴ نویسه باشد.</div>`],
    ['مدل پاسخ‌دهی','کدام پرووایدر برای این Bot جواب بدهد؟ (بعداً هم قابل تغییر است)',()=>`
      <select class="inp" id="w-prov">${providerOpts.map(p=>`<option value="${esc(p.id)}" ${d.provider===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
      ${S.providers.length?'':'<p style="font-size:11.5px;color:var(--text-3);margin-top:8px">هنوز پرووایدری نساخته‌ای — از تنظیمات → چت → پرووایدرها اضافه کن.</p>'}`],
  ];
  const show=i=>openModal(`<div class="wz"><div class="wz-top"><div class="wz-bar"><i style="width:${((i+1)/steps.length*100).toFixed(0)}%"></i></div><small>${i+1} از ${steps.length}</small><button class="sb-icon" id="w-x" aria-label="بستن">${IC.x}</button></div>
    <h3 style="font-size:16px">${steps[i][0]}</h3><p style="font-size:13px">${steps[i][1]}</p>${steps[i][2]()}
    <div class="wz-ft">${i?'<button class="btn ghost" id="w-back">قبلی</button>':''}<button class="btn primary" id="w-ok">${i<steps.length-1?'بعدی':(edit?'ذخیره':'ساخت Bot')}</button></div></div>`, m=>{
    const inp=$('#w-in',m), ok=$('#w-ok',m);
    const validateStep=()=>{
      if(i===0 && !d.name.trim()) return false;
      if(i===4){
        const u=$('#w-user',m).value.trim().toLowerCase();
        const p=$('#w-pass',m).value;
        const taken = S.bots.some(b=>b.username===u && b.id!==(edit&&edit.id));
        const okU = /^[a-z0-9_]{3,24}$/.test(u) && !taken;
        const okP = p.length>=4;
        const uerr = $('#w-user-err',m);
        uerr.textContent = taken ? 'این نام کاربری قبلاً توسط Bot دیگری گرفته شده.' : 'فقط حروف انگلیسی، عدد و _ (حداقل ۳ حرف)؛ نباید تکراری باشد.';
        uerr.classList.toggle('show',!okU);
        $('#w-pass-err',m).classList.toggle('show',!okP);
        return okU&&okP;
      }
      return true;
    };
    const next=()=>{
      if(!validateStep()) return;
      if(i<steps.length-1) return show(i+1);
      const bot = edit || {id:uid(), msgs:[], projects:[], createdAt:now()};
      Object.assign(bot,{name:d.name.trim(), mood:d.mood, color:d.color, desc:d.desc.trim(), username:d.username.trim().toLowerCase(), password:d.password, provider:d.provider});
      if(!edit) S.bots.push(bot);
      save(); closeModal(); renderSidebar(); renderBotsPage();
      if(edit && S.activeBotId===bot.id) renderBotChat();
      else openBot(bot.id);
      toast(edit?'Bot ویرایش شد':'Bot ساخته شد — ایجنت‌ها می‌توانند با '+bot.username+' وارد شوند');
    };
    if(inp){
      const key = i===0?'name':(i===3?'desc':null);
      if(key){ inp.focus(); ok.disabled = i===0 && !d.name.trim();
        inp.oninput=()=>{ d[key]=inp.value; ok.disabled = i===0 && !d.name.trim(); };
        inp.onkeydown=e=>{ if(e.key==='Enter'&&!e.shiftKey&&!ok.disabled){ e.preventDefault(); next(); } };
      }
    }
    if(i===4){
      $('#w-user',m).oninput=()=>{ d.username=$('#w-user',m).value; };
      $('#w-pass',m).oninput=()=>{ d.password=$('#w-pass',m).value; };
    }
    if(i===5){ $('#w-prov',m).onchange=()=>{ d.provider=$('#w-prov',m).value; }; }
    const pick=(k,v,el)=>{ d[k]=v; $$('[data-m],[data-c]',m).forEach(x=>x.classList.toggle('sel',x===el)); $('.wz-pv agent-buddy',m)?.setAttribute('color',d.color); };
    $$('[data-m]',m).forEach(x=>x.onclick=()=>pick('mood',x.dataset.m,x));
    $$('[data-c]',m).forEach(x=>x.onclick=()=>pick('color',x.dataset.c,x));
    const cp=$('input[type=color]',m); if(cp) cp.oninput=()=>{ d.color=cp.value; $('.wz-pv agent-buddy',m)?.setAttribute('color',d.color); };
    $('#w-x',m).onclick=closeModal; ok.onclick=next;
    if(i) $('#w-back',m).onclick=()=>show(i-1);
  });
  show(0);
}

/* ---------- new room modal ---------- */
function newRoomModal(){
  if(!S.bots.length){ toast('اول حداقل یک Zuzo Bot بساز'); return; }
  openModal(`
    <div class="m-hd"><h3>اتاق گفتگوی گروهی</h3><button class="sb-icon" id="nr-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd">
      <p style="margin-bottom:4px">چند Zuzo Bot را در یک اتاق مشترک بگذار تا با هم روی موضوع کار کنند.</p>
      <label class="fld">نام اتاق</label>
      <input class="inp" id="nr-name" dir="auto" placeholder="مثلاً جلسه طراحی محصول" maxlength="40">
      <label class="fld">Botهای عضو</label>
      <div style="display:flex;flex-direction:column;gap:4px">
        ${S.bots.map(b=>`<button class="mi" data-bid="${esc(b.id)}" style="border:1px solid var(--border-soft)">${face(b.color,20)}<span class="wrap">${esc(b.name)}</span><span class="chk">${IC.check}</span></button>`).join('')}
      </div>
    </div>
    <div class="m-ft"><button class="btn ghost" id="nr-cancel">انصراف</button><button class="btn primary" id="nr-ok">ساخت اتاق</button></div>`, m=>{
    const sel = new Set();
    $$('.mi[data-bid]',m).forEach(b=>{
      b.classList.remove('sel'); b.querySelector('.chk').style.display='none';
      b.onclick=()=>{
        if(sel.has(b.dataset.bid)){ sel.delete(b.dataset.bid); b.querySelector('.chk').style.display='none'; }
        else{ sel.add(b.dataset.bid); b.querySelector('.chk').style.display=''; }
      };
    });
    $('#nr-x',m).onclick=closeModal; $('#nr-cancel',m).onclick=closeModal;
    $('#nr-name',m).focus();
    $('#nr-ok',m).onclick=()=>{
      const name=$('#nr-name',m).value.trim() || 'اتاق '+(S.rooms.length+1);
      if(!sel.size){ toast('حداقل یک Bot انتخاب کن'); return; }
      const room = {id:uid(), name, bots:[...sel], msgs:[], createdAt:now()};
      S.rooms.push(room); save(); closeModal(); renderSidebar(); openRoom(room.id);
      toast('اتاق ساخته شد');
    };
  });
}

/* ---------- projects list page ---------- */
function renderProjectsPage(){
  const grid = $('#proj-grid');
  if(!S.projects.length){
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">${IC.folder}<div class="t">هنوز پروژه‌ای نیست</div><div class="d">پروژه‌ها گفتگوها، فایل‌ها و Botهای مرتبط را یک‌جا نگه می‌دارند.</div></div>`;
    return;
  }
  grid.innerHTML = S.projects.map(p=>{
    const n = S.chats.filter(c=>c.projectId===p.id).length;
    const bn = (p.bots||[]).length;
    return `<div class="card clickable" data-proj="${esc(p.id)}">
      <div style="display:flex;gap:12px;align-items:flex-start">
        <div class="proj-ic" style="background:${esc(p.color)}26">${IC[p.emoji]||IC.folder}</div>
        <div style="flex:1;min-width:0">
          <div class="t">${esc(p.name)}</div>
          <div class="d">${esc(p.desc||'')}</div>
          <div class="acts-row">
            <span class="chip">${IC.grokLogo&&''}${n} گفتگو</span>
            <span class="chip">${IC.users&&''}${bn} Bot</span>
          </div>
        </div>
      </div>
      <button class="card-del" data-pdel="${esc(p.id)}" title="حذف پروژه">${IC.trash}</button>
    </div>`;
  }).join('');
  $$('[data-proj]',grid).forEach(el=> el.onclick=e=>{ if(e.target.closest('[data-pdel]'))return; openProject(el.dataset.proj); });
  $$('[data-pdel]',grid).forEach(b=> b.onclick=e=>{
    e.stopPropagation();
    const p=S.projects.find(x=>x.id===b.dataset.pdel);
    confirmModal('حذف پروژه؟', `«${esc(p.name)}» حذف می‌شود. گفتگوها در تاریخچه می‌مانند.`, 'حذف', ()=>{
      deleteProject(p.id);
      save(); renderSidebar(); renderProjectsPage(); toast('پروژه حذف شد');
    });
  });
}
function newProjectModal(){
  const colors = ['#7c5cff','#2dd4bf','#f472b6','#fb923c','#60a5fa','#34d399','#f87171','#facc15'];
  const emojis = ['folder','globe','bolt','brain','tools','file','video','star'];
  openModal(`
    <div class="m-hd"><h3>پروژه جدید</h3><button class="sb-icon" id="np-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd">
      <label class="fld">نام</label>
      <input class="inp" id="np-name" dir="auto" placeholder="مثلاً موسیقی هوش مصنوعی من">
      <label class="fld">توضیحات</label>
      <textarea class="inp" id="np-desc" dir="auto" placeholder="این پروژه درباره چیست؟"></textarea>
      <label class="fld">آیکن</label>
      <div class="shape-row" id="np-emojis">${emojis.map((s,i)=>`<div class="shape ${i===0?'sel':''}" data-e="${s}" style="border-radius:12px">${IC[s]}</div>`).join('')}</div>
      <label class="fld">رنگ</label>
      <div class="color-row" id="np-colors">${colors.map((c,i)=>`<div class="swatch ${i===0?'sel':''}" data-c="${c}" style="background:${c}"></div>`).join('')}</div>
      <label class="fld">افزودن Zuzo Bot به پروژه (اختیاری)</label>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${S.bots.map(b=>`<button class="mem-pill" data-addb="${esc(b.id)}">${face(b.color,22)}<span class="mp-n">${esc(b.name)}</span><span class="mp-x">${IC.plus}</span></button>`).join('')||'<span style="font-size:12px;color:var(--text-3)">هنوز Botی نساخته‌ای</span>'}
      </div>
    </div>
    <div class="m-ft"><button class="btn ghost" id="np-cancel">انصراف</button><button class="btn primary" id="np-ok">ساخت پروژه</button></div>`, m=>{
    let emoji=emojis[0], color=colors[0];
    const selBots = new Set();
    $$('.mem-pill[data-addb]',m).forEach(b=>{ b.dataset.on='0'; b.querySelector('.mp-x').innerHTML=IC.plus; b.onclick=()=>{
      const on = b.dataset.on==='1';
      b.dataset.on = on?'0':'1';
      b.style.borderColor = on?'':'var(--blue)';
      b.querySelector('.mp-x').innerHTML = on?IC.plus:IC.check;
      on ? selBots.delete(b.dataset.addb) : selBots.add(b.dataset.addb);
    };});
    $('#np-x',m).onclick=$('#np-cancel',m).onclick=closeModal;
    $$('.shape',m).forEach(s=>s.onclick=()=>{ $$('.shape',m).forEach(x=>x.classList.remove('sel')); s.classList.add('sel'); emoji=s.dataset.e; });
    $$('.swatch',m).forEach(s=>s.onclick=()=>{ $$('.swatch',m).forEach(x=>x.classList.remove('sel')); s.classList.add('sel'); color=s.dataset.c; });
    $('#np-name',m).focus();
    $('#np-ok',m).onclick=()=>{
      const name=$('#np-name',m).value.trim(); if(!name){ $('#np-name',m).focus(); return; }
      const proj = {id:uid(), name, desc:$('#np-desc',m).value.trim(), color, emoji, bots:[...selBots], createdAt:now()};
      S.projects.push(proj);
      selBots.forEach(bid=>{ const b=S.bots.find(x=>x.id===bid); if(b){ b.projects=b.projects||[]; b.projects.push(proj.id); } });
      save(); closeModal(); renderSidebar(); renderProjectsPage(); openProject(proj.id);
      toast('پروژه ساخته شد');
    };
  });
}

/* ---------- project detail page ---------- */
function openProject(id){
  S.activeProjectId = id; save();
  renderSidebar(); renderProjectPage(); go('project');
}
function renderProjectPage(){
  const p = S.projects.find(x=>x.id===S.activeProjectId);
  const body = $('#pd-body');
  if(!p){ $('#pd-title').textContent=''; body.innerHTML=''; return; }
  $('#pd-title').innerHTML = `<span class="proj-ic" style="background:${esc(p.color)}26;width:34px;height:34px;font-size:15px">${IC[p.emoji]||IC.folder}</span> ${esc(p.name)}`;
  const chats = S.chats.filter(c=>c.projectId===p.id).sort((a,b)=>b.createdAt-a.createdAt);
  const members = (p.bots||[]).map(id=>S.bots.find(b=>b.id===id)).filter(Boolean);
  body.innerHTML = `
    <div class="pd-sec"><h3>درباره پروژه</h3>
      <div class="pd-desc" dir="auto">${esc(p.desc||'بدون توضیح — از منوی سایدبار توضیحات را ویرایش کن.')}</div>
    </div>
    <div class="pd-sec"><h3>Zuzo Botهای عضو (${members.length})</h3>
      <div class="mem-grid">
        ${members.map(b=>`<span class="mem-pill" data-openbot="${esc(b.id)}">${face(b.color,26)}<span class="mp-n">${esc(b.name)}</span><span class="mp-x" data-rmbot="${esc(b.id)}" title="حذف از پروژه">${IC.x}</span></span>`).join('')}
        <button class="mem-add" id="pd-add2">${IC.plus}<span>افزودن Bot</span></button>
      </div>
      ${members.length?`<p style="font-size:12px;color:var(--text-3);margin-top:10px">این Botها محتوای پروژه را می‌بینند و در گفتگوی اتاق مشترک پروژه شرکت می‌کنند.</p>`:''}
    </div>
    <div class="pd-sec"><h3>گفتگوهای پروژه (${chats.length})</h3>
      ${chats.length ? chats.map(c=>`<div class="list-row" data-openchat="${esc(c.id)}">
        <div class="th" style="border-radius:50%"><span style="width:16px;height:16px;display:inline-flex">${IC.grokLogo}</span></div>
        <div class="inf"><div class="n" dir="auto">${esc(c.title)}</div><div class="m">${new Date(c.createdAt).toLocaleString(LOC())}</div></div>
        <div class="acts"><button class="sb-icon" data-rmchat="${esc(c.id)}" style="width:30px;height:30px" title="خروج از پروژه">${IC.x}</button></div>
      </div>`).join('')
      : `<div class="pd-desc">هنوز گفتگویی در این پروژه نیست. با گفتگوی جدید در پروژه شروع کن؛ توضیحات پروژه به مدل داده می‌شود.</div>`}
    </div>
    <div class="pd-sec"><h3>اتاق گفتگوی پروژه</h3>
      <div class="pd-desc" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <span style="flex:1;min-width:200px">یک اتاق مشترک از همه Botهای عضو بساز تا با هم در این پروژه صحبت کنند.</span>
        <button class="btn primary" id="pd-room">${IC.users}<span>ساخت اتاق از عضوها</span></button>
      </div>
    </div>`;
  $$('[data-openbot]',body).forEach(el=>el.onclick=e=>{ if(e.target.closest('[data-rmbot]'))return; openBot(el.dataset.openbot); });
  $$('[data-rmbot]',body).forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    p.bots = p.bots.filter(id=>id!==el.dataset.rmbot);
    const b=S.bots.find(x=>x.id===el.dataset.rmbot); if(b) b.projects=(b.projects||[]).filter(id=>id!==p.id);
    save(); renderProjectPage(); toast('Bot از پروژه حذف شد');
  });
  $$('[data-openchat]',body).forEach(el=>el.onclick=e=>{ if(e.target.closest('[data-rmchat]'))return; openChat(el.dataset.openchat); });
  $$('[data-rmchat]',body).forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    const c=S.chats.find(x=>x.id===el.dataset.rmchat); if(c) c.projectId=null;
    save(); renderProjectPage(); toast('گفتگو از پروژه خارج شد');
  });
  $('#pd-add2',body).onclick=()=>projectBotsModal(p);
  $('#pd-room',body).onclick=()=>{
    if(!(p.bots||[]).length){ toast('اول یک Bot به پروژه اضافه کن'); return; }
    let room = S.rooms.find(r=>r.projectId===p.id);
    if(!room){ room = {id:uid(), name:'اتاق '+p.name, bots:[...p.bots], msgs:[], projectId:p.id, createdAt:now()}; S.rooms.push(room); save(); toast('اتاق پروژه ساخته شد'); }
    openRoom(room.id);
  };
}

/* ================================================================
   AGENT VIEW — optimized chat page for bots' agents
================================================================ */
let AG = {bot:null};   // agent session
function agentEnter(bot){
  AG.bot = bot;
  sessionSet({role:'bot', botId:bot.id, username:bot.username, at:now()});
  $('#auth').classList.add('hidden');
  $('#app').classList.add('hidden');
  $('#ag-face').innerHTML = face(bot.color,34);
  $('#ag-name').textContent = bot.name;
  $('#ag-sub').textContent = 'ورود به‌عنوان ' + bot.username + ' — فقط چت این Bot';
  $('#agent-app').classList.add('show');
  document.body.classList.add('auth-mode');
  renderAgentChat();
}
function agentExit(){
  AG.bot = null;
  sessionSet(null);
  $('#agent-app').classList.remove('show');
  document.body.classList.remove('auth-mode');
}
function renderAgentChat(){
  const st = $('#agent-stream');
  st.innerHTML = '';
  const bot = AG.bot; if(!bot) return;
  bot.msgs = bot.msgs||[];
  if(!bot.msgs.length){
    st.innerHTML = `<div class="agent-welcome">
      <div class="aw-face">${bud(bot,110)}</div>
      <h2>سلام، من «${esc(bot.name)}» هستم</h2>
      <p>${esc(bot.desc||'پیامت را بنویس؛ مختصر و ساختارمند جواب می‌دهم.')} (این صفحه برای ایجنت‌ها بهینه شده است)</p>
      <div class="aw-tags"><button data-fill="وضعیت را خلاصه کن">خلاصه وضعیت</button><button data-fill="وظیفه بعدی را پیشنهاد بده">وظیفه بعدی</button></div>
    </div>`;
    $$('[data-fill]',st).forEach(b=>b.onclick=()=>{ const i=$('#agent-input'); i.value=b.dataset.fill; i.focus(); syncAgentComposer(); });
    return;
  }
  bot.msgs.forEach(m=>{ if(!m.sys) st.appendChild(renderMsg(m, m.role==='bot'?bot:null)); });
  if(busy.has(bot.id)) st.appendChild(typingEl());
  $('#agent-scroll').scrollTop = $('#agent-scroll').scrollHeight;
}
function syncAgentComposer(){
  const inp = $('#agent-input'), send = $('#agent-send');
  send.style.display = inp.value.trim() ? 'inline-flex' : 'none';
  inp.style.height='auto';
  inp.style.height = Math.min(inp.scrollHeight,180)+'px';
}
async function agentSend(){
  const i=$('#agent-input'), t=i.value.trim(), b=AG.bot; if(!t||!b||busy.has(b.id)) return;
  i.value=''; syncAgentComposer(); await sendBotMsg(t,b.id,b.username);
}

/* ================================================================
   GROK v3 — SETTINGS + PROVIDERS + EVENTS + BOOT
================================================================ */

/* ---------- settings ---------- */
const SETTINGS_SECTIONS = {
  general:{label:'عمومی', items:[
    {type:'theme', n:'ظاهر', d:'حالت روشن یا تاریک'},
    {k:'lang', n:'زبان', d:'زبان رابط کاربری', type:'select', opts:['فارسی','English']},
    {k:'sound', n:'افکت صوتی', d:'پخش صدا وقتی پاسخ آماده شد', type:'toggle'},
  ]},
  chat:{label:'چت', items:[
    {k:'autoscroll', n:'اسکرول خودکار', d:'دنبال کردن پیام‌های جدید', type:'toggle'},
    {type:'providers', n:'پرووایدرها', d:''},
    {type:'defaultProvider', n:'مدل پیش‌فرض چت‌های جدید', d:'از منوی کنار جعبه پیام هم قابل تغییر است'},
  ]},
  data:{label:'داده‌ها', items:[
    {type:'storage', n:'فضای ذخیره فایل‌ها', d:''},
    {type:'action', act:'manageChats', n:'مدیریت گفتگوها', d:'بازبینی یا حذف گفتگوها'},
    {type:'action', act:'clearAll', n:'پاک کردن همه داده‌ها', d:'بازنشانی کامل برنامه', danger:true},
  ]},
  about:{label:'درباره', items:[
    {type:'action', act:'release', n:'یادداشت‌های نسخه', d:'چه چیزهایی تازه است'},
    {type:'action', act:'logout', n:'خروج از حساب', d:'خارج شدن از این دستگاه', danger:true},
  ]},
};
function providerListHTML(){
  if(!S.providers.length)
    return `<div class="pd-desc" style="margin-bottom:10px">پرووایدری نیست. یک پرووایدر سفارشی (OpenAI / OpenRouter / Ollama یا هر سرویس سازگار) اضافه کن تا چت و Botها از آن مدل استفاده کنند.</div>`;
  return S.providers.map(p=>`
    <div class="prov-card" data-pv="${esc(p.id)}">
      <div class="pc-ic">${IC.plug}</div>
      <div class="inf">
        <div class="n">${esc(p.name)} ${p.model?`<span class="chip" dir="ltr">${esc(p.model)}</span>`:''} <span class="pill ok">فعال</span></div>
        <div class="m mono-inp" style="direction:ltr;text-align:left">${esc(p.baseUrl)}</div>
        <div class="kv">کلید: ${p.apiKey ? '•'.repeat(Math.min(p.apiKey.length,12)) : '—'} · مدل پیش‌فرض چت: ${S.settings.defaultProvider===p.id?'بله':'خیر'}</div>
      </div>
      <div class="pc-acts">
        <button class="sb-icon" data-pv-edit="${esc(p.id)}" title="ویرایش" style="width:32px;height:32px">${IC.pencil}</button>
        <button class="sb-icon" data-pv-del="${esc(p.id)}" title="حذف" style="width:32px;height:32px;color:var(--danger)">${IC.trash}</button>
      </div>
    </div>`).join('');
}
function bindProviderEvents(body, focusSection){
  $$('[data-pv-edit]',body).forEach(b=>b.onclick=()=>providerModal(getProvider(b.dataset.pvEdit), ()=>renderSettings(focusSection)));
  $$('[data-pv-del]',body).forEach(b=>b.onclick=()=>{
    const p = getProvider(b.dataset.pvDel);
    confirmModal('حذف پرووایدر؟', `«${esc(p.name)}» حذف می‌شود. چت‌ها و Botهایی که از آن استفاده می‌کنند به مدل دمو برمی‌گردند.`, 'حذف', ()=>{
      S.providers = S.providers.filter(x=>x.id!==p.id);
      if(S.settings.defaultProvider===p.id) S.settings.defaultProvider='';
      S.chats.forEach(c=>{ if(c.provider===p.id) c.provider='fast'; });
      S.bots.forEach(bt=>{ if(bt.provider===p.id) bt.provider=''; });
      save(); renderSettings(focusSection); toast('پرووایدر حذف شد');
    });
  });
}
function providerModal(editP, onChange){
  const d = {name:'', baseUrl:'https://api.openai.com/v1', apiKey:'', model:'gpt-4o-mini', systemPrompt:'', ...(editP?JSON.parse(JSON.stringify(editP)):{})};
  const presets = [
    {n:'OpenAI', url:'https://api.openai.com/v1', model:'gpt-4o-mini'},
    {n:'OpenRouter', url:'https://openrouter.ai/api/v1', model:'openai/gpt-4o-mini'},
    {n:'Groq', url:'https://api.groq.com/openai/v1', model:'llama-3.3-70b-versatile'},
    {n:'Ollama (لوکال)', url:'http://localhost:11434/v1', model:'llama3.2'},
  ];
  openModal(`
    <div class="m-hd"><h3>${editP?'ویرایش پرووایدر':'پرووایدر سفارشی جدید'}</h3><button class="sb-icon" id="pv-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd">
      <p style="margin-bottom:4px">هر سرویس سازگار با OpenAI (Chat Completions) پشتیبانی می‌شود.</p>
      <label class="fld">نام پرووایدر</label>
      <input class="inp" id="pv-name" dir="auto" placeholder="مثلاً OpenAI شخصی" value="${esc(d.name)}">
      <label class="fld">Base URL</label>
      <input class="inp mono-inp" id="pv-url" dir="ltr" placeholder="https://api.example.com/v1" value="${esc(d.baseUrl)}">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        ${presets.map((p,i)=>`<button class="btn ghost" data-preset="${i}" style="height:28px;font-size:11.5px">${esc(p.n)}</button>`).join('')}
      </div>
      <label class="fld">کلید API</label>
      <div class="cred-box"><input class="inp mono-inp" id="pv-key" dir="ltr" type="password" placeholder="sk-..." value="${esc(d.apiKey)}">
        <button type="button" class="eye" id="pv-eye">${IC.eye}</button></div>
      <label class="fld">نام مدل</label>
      <input class="inp mono-inp" id="pv-model" dir="ltr" placeholder="gpt-4o-mini" value="${esc(d.model)}">
      <label class="fld">دستور سیستمی (اختیاری)</label>
      <textarea class="inp" id="pv-sys" dir="auto" placeholder="مثلاً: همیشه فارسی و خلاصه جواب بده">${esc(d.systemPrompt)}</textarea>
    </div>
    <div class="m-ft">
      <button class="btn ghost" id="pv-test">تست اتصال</button>
      <button class="btn primary" id="pv-ok">${editP?'ذخیره':'افزودن'}</button>
    </div>`, m=>{
    $('#pv-x',m).onclick=closeModal;
    $$('.eye',m).forEach(eye=>eye.onclick=()=>{ const k=$('#pv-key',m); k.type = k.type==='password'?'text':'password'; });
    $$('[data-preset]',m).forEach(b=>b.onclick=()=>{
      const p=presets[+b.dataset.preset];
      $('#pv-url',m).value=p.url; $('#pv-model',m).value=p.model;
      if(!$('#pv-name',m).value) $('#pv-name',m).value=p.n;
    });
    const collect=()=>({
      name:$('#pv-name',m).value.trim()||'پرووایدر بدون نام',
      baseUrl:$('#pv-url',m).value.trim(),
      apiKey:$('#pv-key',m).value.trim(),
      model:$('#pv-model',m).value.trim(),
      systemPrompt:$('#pv-sys',m).value.trim(),
    });
    $('#pv-test',m).onclick=async()=>{
      const c=collect();
      if(!c.baseUrl){ toast('Base URL را وارد کن'); return; }
      const btn=$('#pv-test',m); btn.textContent='در حال تست...'; btn.disabled=true;
      try{
        await callProvider({...c, name:'test'}, [{role:'user',content:'ping'}]);
        toast('اتصال موفق بود ✓');
      }catch(err){ toast('خطا: '+err.message); }
      btn.textContent='تست اتصال'; btn.disabled=false;
    };
    $('#pv-ok',m).onclick=()=>{
      const c=collect();
      if(!c.baseUrl || !c.model){ toast('Base URL و نام مدل لازم است'); return; }
      if(editP){ Object.assign(editP, c); }
      else { const p=Object.assign({id:uid(), createdAt:now()}, c); S.providers.push(p); if(!S.settings.defaultProvider) S.settings.defaultProvider=p.id; }
      save(); closeModal(); onChange&&onChange(); toast(editP?'پرووایدر ذخیره شد':'پرووایدر اضافه شد');
    };
  });
}
function renderSettings(focusSection){
  const body = $('#settings-body');
  focusSection = focusSection || 'general';
  let html = `<div class="set-group"><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">`;
  for(const [k,v] of Object.entries(SETTINGS_SECTIONS))
    html += `<button class="btn ${k===focusSection?'primary':'ghost'}" data-set-tab="${k}" style="height:32px;font-size:12.5px">${v.label}</button>`;
  html += `</div></div>`;
  const sec = SETTINGS_SECTIONS[focusSection];
  html += `<div class="set-group"><div class="card" style="padding:6px 16px">`;
  sec.items.forEach(it=>{
    if(it.type==='providers'){
      html += `<div style="padding:10px 0 6px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          <div class="inf" style="flex:1"><div class="n">پرووایدرهای مدل (Custom Providers)</div><div class="d">پرووایدر سفارشی اضافه کن تا چت‌ها و Zuzo Botها از مدل‌های آن استفاده کنند</div></div>
          <button class="btn primary" id="set-add-prov">${IC.plus}<span>افزودن پرووایدر</span></button>
        </div>
        <div id="set-prov-list">${providerListHTML()}</div>
      </div>`;
      return;
    }
    if(it.type==='defaultProvider'){
      const opts = [...MODES.map(m=>({id:m.id,name:'داخلی: '+m.name})), ...S.providers.map(p=>({id:p.id,name:p.name+(p.model?' · '+p.model:'')}))];
      html += `<div class="set-row" style="cursor:default">
        <div class="inf"><div class="n">${it.n}</div><div class="d">${it.d}</div></div>
        <select class="sel" data-def-prov>${opts.map(o=>`<option value="${o.id}" ${S.settings.defaultProvider===o.id?'selected':''}>${esc(o.name)}</option>`).join('')}</select></div>`;
      return;
    }
    if(it.type==='storage'){
      const mb = JSON.stringify(S).length*2/1048576, used = Math.min(1, mb/10);
      html += `<div class="set-row" style="cursor:default">
        <div class="inf"><div class="n">${it.n}</div>
        <div class="storage"><div class="bar"><i style="width:${(used*100).toFixed(0)}%"></i></div><div class="lb">${mb.toFixed(2)} مگابایت از حدود ۱۰ مگابایت حافظه مرورگر</div></div></div></div>`;
      return;
    }
    if(it.type==='theme'){
      html += `<div class="set-row" style="cursor:default">
        <div class="inf"><div class="n">${it.n}</div><div class="d">${it.d}</div></div>
        <div style="display:flex;gap:6px">
          <button class="btn ${S.theme!=='light'?'primary':'ghost'}" data-theme-set="dark">${IC.moon} تاریک</button>
          <button class="btn ${S.theme==='light'?'primary':'ghost'}" data-theme-set="light">${IC.sun} روشن</button>
        </div></div>`;
      return;
    }
    if(it.type==='select'){
      html += `<div class="set-row" style="cursor:default">
        <div class="inf"><div class="n">${it.n}</div><div class="d">${it.d}</div></div>
        <select class="sel" data-set-sel="${it.k}">${it.opts.map(o=>`<option ${S.settings[it.k]===o?'selected':''}>${o}</option>`).join('')}</select></div>`;
      return;
    }
    if(it.type==='toggle'){
      html += `<div class="set-row" data-toggle="${it.k}">
        <div class="inf"><div class="n">${it.n}</div><div class="d">${it.d}</div></div>
        <button class="tgl ${S.settings[it.k]?'on':''}" aria-label="کلید"></button></div>`;
      return;
    }
    html += `<div class="set-row" data-action="${it.act}" ${it.danger?'style="color:var(--danger)"':''}>
      ${it.danger?IC.door:''}
      <div class="inf"><div class="n">${it.n}</div><div class="d">${it.d}</div></div>
      ${IC.chevR}</div>`;
  });
  html += `</div></div>`;
  body.innerHTML = html;
  $$('[data-set-tab]',body).forEach(b=>b.onclick=()=>renderSettings(b.dataset.setTab));
  $$('[data-toggle]',body).forEach(r=>r.onclick=()=>{
    const k=r.dataset.toggle; S.settings[k]=!S.settings[k];
    save(); renderSettings(focusSection);
  });
  $$('[data-theme-set]',body).forEach(b=>b.onclick=()=>{ setTheme(b.dataset.themeSet); renderSettings(focusSection); });
  $$('[data-set-sel]',body).forEach(s=>s.onchange=()=>{ S.settings[s.dataset.setSel]=s.value; save(); if(s.dataset.setSel==='lang') location.reload(); });
  $$('[data-def-prov]',body).forEach(s=>s.onchange=()=>{ S.settings.defaultProvider=s.value; save(); toast('مدل پیش‌فرض ذخیره شد'); });
  const addB = $('#set-add-prov',body);
  if(addB) addB.onclick=()=>providerModal(null, ()=>renderSettings(focusSection));
  bindProviderEvents(body, focusSection);
  $$('[data-action]',body).forEach(r=>r.onclick=()=>{
    const a = r.dataset.action;
    if(a==='manageChats'){ go('history'); renderHistory(); }
    if(a==='clearAll') confirmModal('پاک کردن همه داده‌ها؟','همه گفتگوها، پروژه‌ها، Botها، اتاق‌ها و پرووایدرها حذف می‌شوند و برنامه بازنشانی می‌شود.','پاک کردن',()=>{
      localStorage.removeItem(LS_KEY); sessionStorage.clear();
      location.reload();
    });
    if(a==='logout') confirmModal('خروج از حساب؟','از Zuzo روی این دستگاه خارج می‌شوی.','خروج',()=>{ agentExit(); doLogout(); },false);
    if(a==='release'){
      openModal(`<div class="m-hd"><h3>یادداشت‌های نسخه</h3><button class="sb-icon" id="rn-x" style="width:30px;height:30px">${IC.x}</button></div><div class="m-bd">
      <p style="font-weight:700;color:var(--text)">نسخه ۳</p>
      <p>• صفحه لاگین با حساب admin/admin و ورود اختصاصی ایجنت‌ها به Zuzo Botها</p>
      <p>• پرووایدر سفارشی در تنظیمات → چت؛ قابل استفاده در چت‌ها، پروژه‌ها و Botها</p>
      <p>• ساخت پروژه با دکمه + کنار سایدبار؛ اتصال تکی یا گروهی Botها به پروژه‌ها و اتاق مشترک</p>
      <p>• حذف کامل گفتگوها، پروژه‌ها، Botها و اتاق‌ها از منوهای کنار هر آیتم</p></div>`, m=>{ $('#rn-x',m).onclick=closeModal; });
    }
  });
}

/* ---------- model menu (modes + custom providers) ---------- */
function setMode(id){
  S.settings.defaultProvider = id;
  const chat = currentChat();
  if(chat && document.body.dataset.page==='chat') chat.provider = id;
  save();
  const nm = modelName(id);
  if(typeof window.applyModelNames === 'function') window.applyModelNames();
  else { $('#home-model-name').textContent = nm; $('#chat-model-name').textContent = nm; }
  if(typeof window.updateTopbar === 'function') window.updateTopbar();
  toast('مدل: '+nm);
}
function openModelMenu(anchor){
  const m = $('#menu-model');
  m.innerHTML = `<div class="hd">حالت‌های داخلی</div>` + MODES.map(md=>`
    <div class="model-it" data-mode="${md.id}">
      ${md.icon}
      <div class="wrap"><div class="nm">${md.name}</div><div class="ds">${md.desc}</div></div>
      ${S.settings.defaultProvider===md.id?`<span class="chk">${IC.check}</span>`:''}
    </div>`).join('') +
    (S.providers.length?`<div class="sep"></div><div class="hd">پرووایدرهای سفارشی</div>` + S.providers.map(p=>`
      <div class="model-it" data-mode="${esc(p.id)}">
        ${IC.plug}
        <div class="wrap"><div class="nm">${esc(p.name)}</div><div class="ds" dir="ltr" style="text-align:left">${esc(p.model||'')}</div></div>
        ${S.settings.defaultProvider===p.id?`<span class="chk">${IC.check}</span>`:''}
      </div>`).join(''):'') +
    `<div class="sep"></div>` + miHTML(IC.gear,'مدیریت پرووایدرها',{act:'manage'});
  showMenu(m, anchor);
  $$('[data-mode]',m).forEach(el=> el.onclick = ()=>{ closeMenus(); setMode(el.dataset.mode); });
  const mg = m.querySelector('[data-act="manage"]');
  if(mg) mg.onclick = ()=>{ closeMenus(); go('settings'); renderSettings('chat'); };
}

/* ---------- plus menu ---------- */
function openPlusMenu(anchor, page){
  const m = $('#menu-model');
  m.innerHTML = `
    <div class="hd">افزودن به گفتگو</div>
    ${miHTML(IC.upload,'آپلود فایل',{act:'upload', sub:'PDF، DOCX، تصویر، CSV...'})}
    ${miHTML(IC.eye,'تحلیل تصویر و صفحه',{act:'vision', sub:'اسکرین‌شات یا عکس را تحلیل کن'})}
    ${miHTML(IC.folder,'شروع در پروژه',{act:'projects', sub:'گفتگوی جدید داخل یک پروژه'})}
    ${miHTML(IC.file,'فایل‌های من',{act:'files', sub:'مرور فایل‌های آپلودشده'})}`;
  showMenu(m, anchor);
  const acts = {};
  $$('.mi',m).forEach(b=> acts[b.dataset.act] = b);
  acts.upload.onclick = ()=>{ closeMenus(); triggerFileInput(page); };
  acts.vision.onclick = ()=>{ closeMenus(); go('vision'); };
  acts.projects.onclick = ()=>{ closeMenus(); S.projects.length ? projectPickerForNewChat() : newProjectModal(); };
  acts.files.onclick = ()=>{ closeMenus(); S.libTab='files'; save(); go('library'); renderLibrary(); };
}
function projectPickerForNewChat(){
  openModal(`
    <div class="m-hd"><h3>شروع گفتگو در پروژه</h3><button class="sb-icon" id="mv-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd" style="display:flex;flex-direction:column;gap:4px">
      ${S.projects.map(p=>`<button class="mi" data-pid="${esc(p.id)}" style="border:1px solid var(--border-soft)"><span style="width:16px;height:16px;display:inline-flex">${IC[p.emoji]||IC.folder}</span><span class="wrap">${esc(p.name)}</span></button>`).join('')}
    </div>`, m=>{
    $('#mv-x',m).onclick = closeModal;
    $$('.mi[data-pid]',m).forEach(b=>b.onclick=()=>{
      S.pendingProject = b.dataset.pid; save(); closeModal();
      newChat(); S.pendingProject = b.dataset.pid;
      toast('گفتگوی جدید در «'+S.projects.find(p=>p.id===S.pendingProject).name+'» ساخته می‌شود');
    });
  });
}

/* ---------- history ---------- */
function renderHistory(){
  const body = $('#hist-body');
  const q = ($('#hist-search').value||'').toLowerCase();
  const chats = [...S.chats].sort((a,b)=>b.createdAt-a.createdAt).filter(c=>!c.priv).filter(c=>!q||c.title.toLowerCase().includes(q));
  if(!chats.length){ body.innerHTML = `<div class="empty-state">${IC.clock}<div class="t">گفتگویی پیدا نشد</div></div>`; return; }
  body.innerHTML = chats.map(c=>{
    const proj = S.projects.find(p=>p.id===c.projectId);
    return `<div class="list-row" data-hc="${esc(c.id)}">
      <div class="th" style="border-radius:50%;padding:8px"><span style="width:16px;height:16px;display:inline-flex">${IC.grokLogo}</span></div>
      <div class="inf"><div class="n" dir="auto">${c.pinned?`<span class="tic sm">${IC.pin}</span> `:''}${esc(c.title)}${proj?` <span style="font-size:11px;color:var(--text-3)">· ${esc(proj.name)}</span>`:''}</div>
      <div class="m">${new Date(c.createdAt).toLocaleString(LOC())}</div></div>
      <div class="acts"><button class="sb-icon" data-hc-del="${esc(c.id)}" style="width:30px;height:30px;color:var(--danger)">${IC.trash}</button></div>
    </div>`;
  }).join('');
  $$('[data-hc]',body).forEach(el=> el.onclick=e=>{ if(e.target.closest('[data-hc-del]'))return; openChat(el.dataset.hc); });
  $$('[data-hc-del]',body).forEach(b=>b.onclick=e=>{
    e.stopPropagation();
    const c = S.chats.find(x=>x.id===b.dataset.hcDel);
    confirmModal('حذف گفتگو؟', `«${esc(c.title)}» برای همیشه حذف می‌شود.`, 'حذف', ()=>{
      S.chats = S.chats.filter(x=>x.id!==c.id);
      if(S.activeChatId===c.id){ S.activeChatId=null; go('home'); }
      save(); renderSidebar(); renderHistory(); toast('گفتگو حذف شد');
    });
  });
}

/* ---------- library ---------- */
function genArtSVG(seed){
  const hue=(seed*47)%360;
  const circles=Array.from({length:6},(_,i)=>{
    const cx=(seed*37+i*53)%400, cy=(seed*61+i*97)%400, r=20+((seed*13+i*31)%70);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="hsla(${(hue+i*40)%360},80%,65%,0.32)"/>`;
  }).join('');
  return 'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},65%,52%)"/><stop offset="1" stop-color="hsl(${(hue+70)%360},65%,42%)"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/>${circles}<path d="M0 320 Q 100 260 200 320 T 400 300 V 400 H 0 Z" fill="rgba(0,0,0,.22)"/></svg>`);
}
function renderLibrary(){
  const body = $('#lib-body');
  const q = (S.libSearch||'').toLowerCase();
  $$('#lib-tabs .tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===S.libTab));
  $('#lib-sort').value=S.libSort; $('#lib-search-inp').value=S.libSearch||'';
  $('#lib-view-lbl').textContent = S.libView==='grid'?'شبکه‌ای':'لیستی';
  if(S.libTab==='projects'){
    body.innerHTML = `<div class="proj-grid">${S.projects.map(p=>`
      <div class="card clickable" data-proj="${esc(p.id)}"><div style="display:flex;gap:12px;align-items:center"><div class="proj-ic" style="background:${esc(p.color)}26">${IC[p.emoji]||IC.folder}</div><div><div class="t">${esc(p.name)}</div><div class="d">${esc(p.desc||'')}</div></div></div></div>`).join('')||`<div class="empty-state" style="grid-column:1/-1">${IC.folder}<div class="t">پروژه‌ای نیست</div></div>`}</div>`;
    $$('[data-proj]',body).forEach(el=>el.onclick=()=>openProject(el.dataset.proj));
    return;
  }
  let items = S.library.filter(it=>{
    if(S.libTab==='media' && !(it.type==='image')) return false;
    if(S.libTab==='files' && it.type!=='file') return false;
    if(q && !it.name.toLowerCase().includes(q)) return false;
    return true;
  });
  if(S.libSort==='new') items.sort((a,b)=>b.createdAt-a.createdAt);
  if(S.libSort==='old') items.sort((a,b)=>a.createdAt-b.createdAt);
  if(S.libSort==='name') items.sort((a,b)=>a.name.localeCompare(b.name,'fa'));
  if(!items.length){
    body.innerHTML = `<div class="empty-state">${IC.lib}<div class="t">چیزی اینجا نیست</div><div class="d">فایل‌های آپلودشده اینجا نمایش داده می‌شوند.</div></div>`;
    return;
  }
  if(S.libView==='grid'){
    body.innerHTML = `<div class="grid">` + items.map(it=>`
      <div class="tile" data-lib="${esc(it.id)}">
        ${it.svg?`<img src="${esc(it.svg)}" alt="">`:`<div class="tile-ic">${IC.file}</div>`}
        <div class="ovl"><span class="nm">${esc(it.name)}</span><span class="act"><button data-del="${esc(it.id)}" title="حذف">${IC.trash}</button></span></div>
      </div>`).join('') + `</div>`;
  }else{
    body.innerHTML = items.map(it=>`
      <div class="list-row" data-lib="${esc(it.id)}">
        <div class="th">${it.svg?`<img src="${esc(it.svg)}">`:IC.file}</div>
        <div class="inf"><div class="n">${esc(it.name)}</div><div class="m">${new Date(it.createdAt).toLocaleString(LOC())}</div></div>
        <div class="acts"><button class="sb-icon" data-del="${esc(it.id)}" style="width:30px;height:30px;color:var(--danger)">${IC.trash}</button></div>
      </div>`).join('');
  }
  $$('[data-lib]', body).forEach(el=> el.onclick = e=>{ if(e.target.closest('[data-del]')) return; if(S.library.find(x=>x.id===el.dataset.lib)?.svg) openImageViewer(el.dataset.lib); });
  $$('[data-del]', body).forEach(b=> b.onclick = e=>{
    e.stopPropagation();
    const it = S.library.find(x=>x.id===b.dataset.del);
    confirmModal('حذف فایل؟', `«${esc(it.name)}» حذف می‌شود.`, 'حذف', ()=>{
      S.library = S.library.filter(x=>x.id!==b.dataset.del); save(); renderLibrary(); toast('حذف شد');
    });
  });
}
/* image viewer */
let ivList=[], ivIdx=0;
function openImageViewer(id){
  ivList = S.library.filter(it=>it.type==='image');
  ivIdx = Math.max(0, ivList.findIndex(it=>it.id===id));
  if(!ivList.length) return;
  $('#imgviewer').classList.add('show');
  renderIV();
}
function renderIV(){
  const it = ivList[ivIdx];
  $('#iv-img').src = it.svg || '';
  $('#iv-cnt').textContent = `${it.name} · ${ivIdx+1} / ${ivList.length}`;
  $('#iv-strip').innerHTML = ivList.map((x,i)=>`<div class="th ${i===ivIdx?'sel':''}" data-th="${i}"><img src="${esc(x.svg)}"></div>`).join('');
  $$('#iv-strip .th').forEach(t=> t.onclick=()=>{ ivIdx=+t.dataset.th; renderIV(); });
}

/* ---------- theme ---------- */
function setTheme(t){
  S.theme = t; save();
  document.documentElement.dataset.theme = t;
}
function setPrivate(on){
  S.privateMode = on; save();
  $('#tb-private').classList.toggle('on', on);
  toast(on ? 'چت خصوصی روشن شد' : 'چت خصوصی خاموش شد');
}

/* ---------- composer engine ---------- */
const COMP = {
  home:{input:'#home-input', send:'#home-send'},
  chat:{input:'#chat-input', send:'#chat-send'},
  bot:{input:'#bot-input', send:'#bot-send'},
};
const atts = {home:[],chat:[],bot:[]};
function syncComposer(key){
  const cfg = COMP[key]; if(!cfg) return;
  const inp = $(cfg.input), send = $(cfg.send);
  const has = inp.value.trim().length > 0 || atts[key].length > 0;
  send.style.display = has ? 'inline-flex' : 'none';
  inp.style.height = 'auto';
  inp.style.height = Math.min(inp.scrollHeight, 180)+'px';
}
function composerInit(key){
  const cfg = COMP[key]; if(!cfg) return;
  const inp = $(cfg.input), send = $(cfg.send);
  inp.addEventListener('input', ()=> syncComposer(key));
  inp.addEventListener('keydown', e=>{
    if(e.key==='Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); send.click(); }
  });
  send.addEventListener('click', ()=>{
    const v = inp.value.trim();
    if(!v && !atts[key].length) return;
    if((key==='chat'&&busy.has(S.activeChatId))||(key==='bot'&&busy.has(S.activeBotId))){ toast('تا رسیدن پاسخ صبر کن'); return; }
    if(key==='home') S.activeChatId=null;
    inp.value=''; const files=atts[key]; atts[key]=[];
    renderAtts(key); syncComposer(key);
    const text = [...files.map(n=>'فایل پیوست: '+n), v].filter(Boolean).join('\n');
    if(key==='home' || key==='chat') sendChat(text);
    if(key==='bot') sendBotMsg(text);
  });
  syncComposer(key);
}
function renderAtts(key){
  const box=$('#'+key+'-atts'), list=atts[key];
  box.style.display=list.length?'flex':'none';
  box.innerHTML=list.map((a,i)=>`<div class="att-chip">${IC.file}<span>${esc(a)}</span><span class="x" data-rm="${i}">${IC.x}</span></div>`).join('');
  $$('[data-rm]',box).forEach(b=>b.onclick=()=>{ list.splice(+b.dataset.rm,1); renderAtts(key); syncComposer(key); });
}
function triggerFileInput(page){
  const fi=$('#file-input');
  fi.onchange=()=>{ if(fi.files.length){ atts[page].push(...[...fi.files].map(f=>f.name)); renderAtts(page); syncComposer(page); toast('نام فایل پیوست شد'); } fi.value=''; };
  fi.click();
}
function addToLibrary(f){
  const add=img=>{ S.library.push({id:uid(), type:img?'image':'file', name:f.name, svg:img, createdAt:now()}); save(); renderLibrary(); };
  if(!f.type.startsWith('image/')) return add();
  const im=new Image(), url=URL.createObjectURL(f);
  im.onload=()=>{ const k=Math.min(1,800/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=im.width*k; c.height=im.height*k; c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(url); add(c.toDataURL('image/webp',.8)); };
  im.onerror=()=>add(); im.src=url;
}

/* ---------- sidebar toggle ---------- */
function toggleSidebar(){
  if(innerWidth<=900){
    $('#sidebar').classList.toggle('open');
    $('#scrim').classList.toggle('show', $('#sidebar').classList.contains('open'));
    return;
  }
  S.sidebarCollapsed = !S.sidebarCollapsed;
  save(); applySidebar();
}
function applySidebar(){
  const c = S.sidebarCollapsed;
  $('#sidebar').classList.toggle('collapsed', c);
  $('#rail').classList.toggle('show', c);
}
function closeMobileSidebar(){
  $('#sidebar').classList.remove('open');
  $('#scrim').classList.remove('show');
}

/* ---------- search modal ---------- */
function searchModal(){
  openModal(`
    <div class="m-hd"><h3>جستجو</h3><button class="sb-icon" id="se-x" style="width:30px;height:30px">${IC.x}</button></div>
    <div class="m-bd">
      <input class="inp" id="se-inp" placeholder="جستجو در گفتگوها..." style="margin-bottom:8px">
      <div id="se-res" style="display:flex;flex-direction:column;gap:2px;max-height:300px;overflow-y:auto"></div>
    </div>`, m=>{
    $('#se-x',m).onclick=closeModal;
    const inp = $('#se-inp',m); inp.focus();
    const res = $('#se-res',m);
    const renderRes = q=>{
      const needle = String(q||'').trim().toLowerCase();
      const list = S.chats.filter(c=>{
        if(c.priv) return false;
        if(!needle) return true;
        if(String(c.title||'').toLowerCase().includes(needle)) return true;
        return (c.msgs||[]).some(m=>String(m.text||'').toLowerCase().includes(needle));
      });
      res.innerHTML = list.length ? list.map(c=>{
        const hit = needle ? (c.msgs||[]).find(m=>String(m.text||'').toLowerCase().includes(needle)) : null;
        const snip = hit ? String(hit.text||'').replace(/\s+/g,' ').slice(0,90) : '';
        return `<button class="mi" data-open="${esc(c.id)}"><span style="width:16px;height:16px;display:inline-flex">${IC.grokLogo}</span><span class="wrap" dir="auto">${esc(c.title)}${snip?`<div class="sub" dir="auto">${esc(snip)}</div>`:''}</span></button>`;
      }).join('')
        : `<p style="color:var(--text-3);font-size:13px;padding:6px 4px">موردی پیدا نشد</p>`;
      $$('[data-open]',res).forEach(b=>b.onclick=()=>{ closeModal(); openChat(b.dataset.open); });
    };
    renderRes('');
    inp.addEventListener('input', ()=>renderRes(inp.value));
  });
}

/* ---------- AUTH flow ---------- */
function doLogout(){
  sessionSet(null);
  try { agentExit(); } catch(e){}
  try { showApp(); applyAll(); } catch(e){}
}
function tryLogin(user, pass){
  // admin
  if(user===ADMIN_USER && pass===ADMIN_PASS){ return {role:'admin'}; }
  // bot agents
  const bot = S.bots.find(b=>b.username===user && b.password===pass);
  if(bot) return {role:'bot', botId:bot.id};
  return null;
}
function showAuth(){
  $('#auth').classList.remove('hidden');
  $('#app').classList.add('hidden');
  document.body.classList.add('auth-mode');
}
function showApp(){
  $('#auth').classList.add('hidden');
  $('#app').classList.remove('hidden');
  document.body.classList.remove('auth-mode');
}
function initAuth(){
  const form = $('#auth-form'), err = $('#auth-err');
  $('#auth-eye').onclick=()=>{ const p=$('#auth-pass'); p.type = p.type==='password'?'text':'password'; };
  form.onsubmit=e=>{
    e.preventDefault();
    const user = $('#auth-user').value.trim().toLowerCase();
    const pass = $('#auth-pass').value;
    const s = tryLogin(user, pass);
    if(!s){
      err.textContent='نام کاربری یا رمز عبور اشتباه است';
      err.classList.add('show');
      return;
    }
    sessionSet({...s, at:now()});
    err.classList.remove('show');
    if(s.role==='admin'){ showApp(); applyAll(); }
    else agentEnter(S.bots.find(b=>b.id===s.botId));
  };
}

/* ---------- apply/boot ---------- */
function applyAll(){
  document.documentElement.dataset.theme = S.theme;
  applySidebar();
  const dp = S.settings.defaultProvider || S.mode || 'auto';
  const nm = modelName(dp);
  $('#home-model-name').textContent = nm;
  $('#chat-model-name').textContent = nm;
  $('#tb-private').classList.toggle('on', !!S.privateMode);
  renderSidebar();
  renderBotsPage();
  renderLibrary();
  renderProjectsPage();
  renderHistory();
  renderSettings('general');
  go('home');
}
async function boot(){
  await load(); document.documentElement.dataset.theme=S.theme; startI18n();
  $('#ag-out').onclick=doLogout; $('#sec-add-room').onclick=newRoomModal;
  addEventListener('storage',e=>{
    if(e.key!==LS_KEY||!e.newValue) return;
    const keep={activeChatId:S.activeChatId,activeBotId:S.activeBotId,activeProjectId:S.activeProjectId,pendingProject:S.pendingProject}, priv=S.chats.filter(c=>c.priv);
    load(); Object.assign(S,keep); S.chats.push(...priv); document.documentElement.dataset.theme=S.theme;
    if(AG.bot){ AG.bot=S.bots.find(b=>b.id===AG.bot.id); AG.bot?renderAgentChat():doLogout(); return; }
    const p=document.body.dataset.page; if(!p) return;
    renderBotsPage(); renderProjectsPage(); renderHistory(); renderLibrary(); renderProjectPage();
    if(p==='chat') renderChat(); if(p==='botchat') renderBotChat(); go(document.body.dataset.page);
  });
  // events
  $('#sb-toggle').onclick = toggleSidebar;
  $('#tb-panel').onclick = ()=> window.toggleSidePanel && window.toggleSidePanel();
  $('#rail-expand').onclick = toggleSidebar;
  $('#scrim').onclick = closeMobileSidebar;
  $('#mob-menu').onclick = ()=>{ $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); };
  $('#sb-search').onclick = searchModal;
  $('#rail-search').onclick = searchModal;
  $('#new-chat-btn').onclick = newChat;
  $('#mob-new').onclick = newChat;
  $('#rail-new').onclick = newChat;
  $('#rail-settings').onclick = ()=>{ go('settings'); renderSettings('general'); };
  $('#nav-library').onclick = ()=>{ go('library'); renderLibrary(); };
  $('#sec-add-bot').onclick = ()=>newBotModal();
  $('#sec-add-proj').onclick = ()=>newProjectModal();
  $('#sec-add-chat').onclick = newChat;
  $('#tb-bot').onclick = ()=>{ go('bots'); renderBotsPage(); };
  $('#tb-private').onclick = ()=> setPrivate(!S.privateMode);
  $('#foot-account').onclick = e=>{ e.stopPropagation(); accountMenu(e.currentTarget); };
  $('#show-more').onclick = ()=>{ S.chatsExpanded=!S.chatsExpanded; save(); renderSidebar(); };
  // model chips
  $('#home-model').onclick = e=>{ e.stopPropagation(); openModelMenu(e.currentTarget); };
  $('#chat-model').onclick = e=>{ e.stopPropagation(); openModelMenu(e.currentTarget); };
  // plus
  $('#home-plus').onclick = e=>{ e.stopPropagation(); openPlusMenu(e.currentTarget,'home'); };
  $('#chat-plus').onclick = e=>{ e.stopPropagation(); openPlusMenu(e.currentTarget,'chat'); };
  $('#bot-plus').onclick = ()=> triggerFileInput('bot');
  // mic
  $('#home-mic').onclick = ()=>{ const R=window.SpeechRecognition||window.webkitSpeechRecognition; if(!R){ toast('دیکته در این مرورگر پشتیبانی نمی‌شود'); return; } const r=new R(); r.lang=LOC(); r.onresult=ev=>{ const i=$('#home-input'); i.value=(i.value+' '+ev.results[0][0].transcript).trim(); syncComposer('home'); }; r.start(); toast('در حال شنیدن...'); };
  $('#chat-mic').onclick = ()=>{ const R=window.SpeechRecognition||window.webkitSpeechRecognition; if(!R){ toast('دیکته در این مرورگر پشتیبانی نمی‌شود'); return; } const r=new R(); r.lang=LOC(); r.onresult=ev=>{ const i=$('#chat-input'); i.value=(i.value+' '+ev.results[0][0].transcript).trim(); syncComposer('chat'); }; r.start(); toast('در حال شنیدن...'); };
  // suggestions
  $$('.sug').forEach(b=> b.onclick=()=>{ const inp=$('#home-input'); inp.value=b.dataset.fill; inp.focus(); syncComposer('home'); });
  // library
  $$('#lib-tabs .tab').forEach(t=>t.onclick=()=>{ S.libTab=t.dataset.tab; save(); renderLibrary(); });
  $('#lib-view').onclick=()=>{ S.libView=S.libView==='grid'?'list':'grid'; save(); renderLibrary(); };
  $('#lib-sort').onchange=e=>{ S.libSort=e.target.value; save(); renderLibrary(); };
  $('#lib-search-inp').oninput=e=>{ S.libSearch=e.target.value; renderLibrary(); };
  $('#lib-upload').onclick=()=>{
    const fi=$('#file-input');
    fi.onchange=()=>{
      if(fi.files.length){
        [...fi.files].forEach(addToLibrary); toast(fi.files.length+' فایل آپلود شد');
      }
      fi.value='';
    };
    fi.click();
  };
  // projects
  $('#proj-new').onclick = newProjectModal;
  $('#pd-back').onclick = ()=>{ go('projects'); renderProjectsPage(); };
  const pdNew = $('#pd-newchat'); if(pdNew) pdNew.onclick = ()=>{ const p=S.projects.find(x=>x.id===S.activeProjectId); if(!p) return; S.pendingProject=p.id; S.activeChatId=null; save(); renderSidebar(); go('home'); toast('گفتگوی جدید در «'+p.name+'»'); setTimeout(()=>$('#home-input').focus(),60); };
  const pdAdd = $('#pd-add-member'); if(pdAdd) pdAdd.onclick = ()=>{ const p=S.projects.find(x=>x.id===S.activeProjectId); if(p) projectBotsModal(p); };
  $('#pd-del').onclick = ()=>{ const p=S.projects.find(x=>x.id===S.activeProjectId); if(!p) return; confirmModal('حذف پروژه؟', `«${esc(p.name)}» حذف می‌شود.`, 'حذف', ()=>{
    deleteProject(p.id);
    S.activeProjectId=null; save(); renderSidebar(); renderProjectsPage(); go('projects'); toast('پروژه حذف شد');
  }); };
  // bots
  $('#bots-new').onclick = ()=>newBotModal();
  $('#bots-room').onclick = newRoomModal;
  // history
  $('#hist-search').oninput = renderHistory;
  // image viewer
  $('#iv-close').onclick = ()=> $('#imgviewer').classList.remove('show');
  $('#iv-prev').onclick = ()=>{ ivIdx=(ivIdx-1+ivList.length)%ivList.length; renderIV(); };
  $('#iv-next').onclick = ()=>{ ivIdx=(ivIdx+1)%ivList.length; renderIV(); };
  $('#iv-copy').onclick = ()=>{ const im=$('#iv-img'), c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight; c.getContext('2d').drawImage(im,0,0);
    c.toBlob(async b=>{ try{ await navigator.clipboard.write([new ClipboardItem({'image/png':b})]); toast('تصویر کپی شد'); }catch(e){ toast('مرورگر اجازه کپی تصویر را نداد'); } }); };
  $('#iv-save').onclick = ()=>{ const it=ivList[ivIdx], a=document.createElement('a'); a.href=it.svg; a.download=it.name.replace(/\.\w+$/,'')+'.webp'; a.click(); };
  // voice
  $('#voice-end').onclick = ()=>{ $('#voice').classList.remove('show'); toast('گفتگوی صوتی تمام شد'); };
  // agent view composer
  const ai = $('#agent-input');
  ai.addEventListener('input', syncAgentComposer);
  ai.addEventListener('keydown', e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); agentSend(); } });
  // composers for home/chat/bot inputs
  composerInit('home'); composerInit('chat'); composerInit('bot');
  $('#agent-send').onclick = agentSend;
  // chat title rename
  $('#chat-title-btn').onclick = e=>{
    e.stopPropagation();
    if(window.openChatTitleMenu){ window.openChatTitleMenu(e.currentTarget); return; }
    const chat = currentChat(); if(!chat) return;
    promptModal('تغییر نام گفتگو', {value:chat.title}, v=>{ chat.title=v; save(); renderSidebar(); renderHistory(); $('#chat-title-btn').textContent=v; });
  };
  // keyboard shortcuts
  document.addEventListener('keydown', e=>{
    const meta = e.metaKey || e.ctrlKey;
    if(meta && e.key.toLowerCase()==='n'){ e.preventDefault(); newChat(); }
    if(meta && e.key.toLowerCase()==='k'){ e.preventDefault(); searchModal(); }
    if(meta && e.altKey && e.key.toLowerCase()==='b'){ e.preventDefault(); window.toggleSidePanel && window.toggleSidePanel(); return; }
    if(meta && e.key.toLowerCase()==='b'){ e.preventDefault(); toggleSidebar(); }
  });
  // no login screen: open the app directly; bot agent view still works via #bot-login/<username>
  const hash = location.hash || '';
  if (hash.startsWith('#bot-login/')) {
    let uname = '';
    try { uname = decodeURIComponent(hash.slice('#bot-login/'.length)).toLowerCase(); } catch (e) { uname = ''; }
    const lb = uname ? S.bots.find(b => b.username === uname) : null;
    if (lb) { agentEnter(lb); return; }
  }
  showApp(); applyAll();
  console.log('%cZuzo v3 ready','color:#1d9bf0;font-weight:bold');
}
function accountMenu(anchor){
  const m = $('#menu-model');
  m.className = 'menu';
  const av = window.zzUserAvatarHTML ? window.zzUserAvatarHTML(28) : esc((S.userName||'A')[0].toUpperCase());
  m.innerHTML = `
    <div class="hd zz-ac-hd"><span class="zz-ac-av">${av}</span><span class="zz-ac-nm">${esc(S.userName || 'کاربر')}</span></div>
    ${miHTML(IC.users,'پروفایل من')}
    ${miHTML(IC.lib,'کتابخانه')}
    ${miHTML(IC.clock,'تاریخچه')}
    <div class="sep"></div>
    ${miHTML(IC.moon,S.theme==='dark'?'حالت روشن':'حالت تاریک')}
    ${miHTML(IC.gear,'تنظیمات')}`;
  showMenu(m, anchor, {align:'left'});
  const a = $$('.mi', m);
  a[0].onclick = ()=>{ closeMenus(); go('settings'); renderSettings('profile'); };
  a[1].onclick = ()=>{ closeMenus(); go('library'); renderLibrary(); };
  a[2].onclick = ()=>{ closeMenus(); go('history'); renderHistory(); };
  a[3].onclick = ()=>{ closeMenus(); setTheme(S.theme==='dark'?'light':'dark'); };
  a[4].onclick = ()=>{ closeMenus(); go('settings'); renderSettings('general'); };
}
document.addEventListener('DOMContentLoaded', () => { window.__bootDone = boot(); });

