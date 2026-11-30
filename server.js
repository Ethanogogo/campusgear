const crypto=require('crypto'),express=require('express'),Database=require('better-sqlite3'),path=require('path');
const db=new Database(process.env.DB_PATH||(process.env.VERCEL?'/tmp/campusgear2.db':path.join(__dirname,'campusgear2.db')));db.pragma('journal_mode=WAL');
db.exec(`CREATE TABLE IF NOT EXISTS locations(id INTEGER PRIMARY KEY,name,short,city,kind);
CREATE TABLE IF NOT EXISTS vendors(id INTEGER PRIMARY KEY,name,location_id INT,phone,pickup,rating REAL);
CREATE TABLE IF NOT EXISTS categories(name PRIMARY KEY,emoji,color,included);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY,vendor_id INT,name,category,type,price_day INT,deposit INT,quantity INT DEFAULT 1,cond TEXT,active INT DEFAULT 1);
CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,item_id INT,renter_name,renter_email,start_date,end_date,days INT,rental INT,fee INT,status TEXT DEFAULT 'Requested',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name,email UNIQUE,salt,hash,role,vendor_id INT);
CREATE TABLE IF NOT EXISTS sessions(token PRIMARY KEY,user_id INT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS stock_log(id INTEGER PRIMARY KEY,item_id INT,change INT,note,by_user,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS ix_b ON bookings(item_id,status);CREATE INDEX IF NOT EXISTS ix_i ON items(vendor_id);`);
try{db.exec('ALTER TABLE bookings ADD COLUMN units INT DEFAULT 1')}catch{}

// Catalogue templates: 'Name|Type|price per day|deposit'. Every location stocks all of them across its vendors.
const CATS={
Cameras:['📷','#d3dcff','Camera body, lens, battery, charger, memory card and bag','Canon EOS 2000D|DSLR|5000|15000','Nikon D7500|DSLR|7000|20000','Sony Alpha a6400|Mirrorless|8500|25000','Sony Alpha a7 III|Mirrorless|14000|40000','Blackmagic Pocket 4K|Cinema|18000|50000','GoPro HERO12|Action|6500|17000','Insta360 X3|360° camera|8500|25000','Fujifilm Instax Mini 12|Instant|3000|10000'],
Lenses:['🔭','#ffd9d3','Lens, front and rear caps, hood and pouch','50mm f/1.8|Prime|4000|30000','24-70mm f/2.8|Zoom|9000|70000','70-200mm f/2.8|Telephoto|12000|90000','16mm f/1.4|Wide angle|8000|60000','85mm f/1.8|Portrait|6000|40000','100mm f/2.8 Macro|Macro|7000|50000'],
Microphones:['🎙️','#d4f1e4','Microphone, clip or stand, windshield and cable','Rode VideoMic Pro+|Shotgun|4500|30000','Rode Wireless GO II|Wireless lav|6000|40000','Shure SM58|Handheld|2500|15000','Shure SM7B|Podcast|7000|50000','Blue Yeti|USB|3000|20000','Boya BY-M1|Lavalier|1500|8000','Zoom H5|Field recorder|4500|35000'],
Speakers:['🔊','#ffe8c7','Speaker, power cable and carry strap','JBL PartyBox 310|Party speaker|18000|80000','JBL Charge 5|Bluetooth|4000|25000','Yamaha HS8 Pair|Studio monitor|9000|70000','Behringer 12" Active|PA speaker|10000|60000','Bose S1 Pro|Portable PA|12000|80000','Soundcore Boom 2|Outdoor|5000|30000'],
Lighting:['💡','#fff0c2','Light head, stand, power cable and diffuser','Aputure 300D|COB light|10000|60000','Godox SL60W|LED panel|5000|30000','Neewer Ring Light 18"|Ring light|3000|15000','Godox TT600 Flash|Speedlite|4000|25000','Softbox Kit 60x90|Softbox|3500|20000','RGB Tube Light|Tube light|4500|25000'],
Cables:['🔌','#e3e8ec','Cable or adapter, tested before pickup','HDMI 2.0 Cable 3m|HDMI|800|3000','HDMI 2.1 8K Cable 5m|HDMI 2.1|1500|5000','Micro HDMI to HDMI|Micro HDMI|600|2000','HDMI Long Run 15m|HDMI long run|2000|8000','XLR Cable 5m|XLR|700|3000','USB-C to HDMI Adapter|Adapter|1000|5000','VGA to HDMI Converter|Converter|1000|5000','Extension Cord 10m|Power|1000|4000'],
Stabilizers:['🎬','#e3d8ff','Gimbal, battery, charger, quick-release plate and case','DJI RS 3|Gimbal|9000|70000','Zhiyun Crane M3|Gimbal|7000|50000','DJI Osmo Mobile 6|Phone gimbal|4000|25000','Zhiyun Smooth 5|Phone gimbal|3500|22000','Shoulder Rig|Rig|4500|30000'],
Tripods:['🪜','#ece3d6','Support and carry bag','Manfrotto Fluid Tripod|Video tripod|5000|35000','Aluminium Monopod|Monopod|2000|10000','Gorillapod Flexible|Mini tripod|1500|8000','Light Stand 2.8m|Light stand|1500|8000','C-Stand with Boom|C-stand|3500|25000','Boom Pole 3m|Boom pole|2000|10000'],
Drones:['🚁','#d3ecf7','Drone, controller, 3 batteries, propellers and case','DJI Mini 3|Mini drone|20000|150000','DJI Mini 4 Pro|Mini drone|28000|200000','DJI Air 3|Mid-size|35000|250000','DJI Mavic 3|Pro|50000|400000','Potensic Atom|Beginner|12000|90000'],
Projectors:['📽️','#d9f1f0','Projector, remote, power cable and HDMI','Epson EB-X06 Projector|Classroom|12000|80000','BenQ 1080p Projector|Full HD|15000|100000','Mini Portable Projector|Portable|6000|40000','100" Tripod Screen|Screen|4000|25000','55" 4K TV on Stand|Display|15000|90000'],
Audio:['🎛️','#ffdcee','Mixer or interface, power and USB cable','Focusrite Scarlett 2i2|Interface|4000|30000','Yamaha MG10XU|Mixer|6000|40000','Zoom PodTrak P4|Podcast recorder|5000|35000','Behringer Xenyx 1202|Mixer|5500|35000','RODECaster Pro|Podcast mixer|10000|70000'],
Headphones:['🎧','#dde6ff','Headphones, case and spare cable','Sony MDR-7506|Studio|2500|15000','Audio-Technica ATH-M50x|Studio|3000|18000','Beyerdynamic DT 770|Studio|3500|22000','Sony WH-1000XM5|Noise cancelling|4500|30000','In-Ear Monitors|IEM|2500|15000'],
Storage:['💾','#e1f3dc','Card or drive, formatted and tested','SanDisk 128GB V60 SD|SD card|1500|8000','256GB V90 SD|SD card|2500|14000','CFexpress Type B 256GB|CFexpress|4000|30000','Samsung T7 1TB SSD|SSD|3000|20000','2TB Portable HDD|HDD|2000|12000','USB-C Card Reader|Reader|800|4000'],
Power:['🔋','#fde3d3','Battery, charger and case','Sony NP-FZ100 Set|Camera battery|2000|12000','Canon LP-E17 Set|Camera battery|1500|10000','V-Mount 98Wh Battery|V-mount|4500|35000','Anker 20000 Power Bank|Power bank|2000|12000','300W Power Station|Power station|9000|60000'],
Accessories:['🎒','#e9e4d8','Item and carry bag','Camera Backpack|Bag|2500|15000','Hard Case|Case|3000|20000','Clapperboard Slate|Slate|1000|5000','Teleprompter|Teleprompter|8000|60000','5-in-1 Reflector|Reflector|1500|8000','Green Screen 2x3m|Backdrop|4000|20000'],
Editing:['💻','#d5e8ff','Device, charger and sleeve','MacBook Pro M2|Laptop|15000|200000','Editing Laptop RTX 4060|Laptop|14000|180000','iPad Pro + Pencil|Tablet|10000|150000','Wacom Intuos Pro|Drawing tablet|5000|45000','27" 4K Monitor|Monitor|6000|50000']};
const LOC=[
['Pan-Atlantic University','PAU','Lekki, Lagos','School','Frame Lab:Student centre|Lens & Co:Hostel B lobby|Pitch Pixels:Sports complex gate'],
['University of Lagos','UNILAG','Akoka, Lagos','School','Akoka Visuals:Faculty of Arts gate|Lagoon Gear:Main library steps|Court Side Media:Sports centre'],
['Covenant University','CU','Ota, Ogun','School','Ota Media Hub:Media centre Block C|Canaan Creators:Hall of residence lobby|Tigers Eye:Sports arena'],
['University of Ibadan','UI','Ibadan, Oyo','School','Bodija Creatives:Bodija gate|Premier Lens:Faculty of Arts|Pitch Perfect UI:Sports complex'],
['Obafemi Awolowo University','OAU','Ile-Ife, Osun','School','Ife Shoots:Student union building|Oduduwa Gear:Hall 3 gate|Pitch Frames OAU:Sports centre'],
['University of Nigeria, Nsukka','UNN','Nsukka, Enugu','School','Enugu Lens House:Hostel gate|Lion Gear:Faculty of Arts|Nsukka Kinetic:Sports complex'],
['Lagos State University','LASU','Ojo, Lagos','School','Ojo Optics:Main gate|LASU Creatives:Mass Comm block|Ojo Pitch Media:Stadium gate'],
['Babcock University','BU','Ilishan-Remo, Ogun','School','Remo Lens:Student centre|Babcock Frames:Library lobby|Hall Hub BU:Hall of residence'],
['Yaba Creator Hub','YABA','Yaba, Lagos','Hub','Yaba Rentals:Herbert Macaulay Way|Tech Row Gear:Tech cluster office|Mainland Studios:Sabo pickup point'],
['Abuja Creator Hub','ABJ','Wuse 2, Abuja','Hub','Capital Cameras:Wuse 2 office|Zone 4 Gear:Zone 4 plaza|Gwarinpa Studios:Gwarinpa pickup point']];

if(!db.prepare('SELECT 1 FROM locations').get())db.transaction(()=>{
 const T=[];for(const[c,a]of Object.entries(CATS)){db.prepare('INSERT INTO categories VALUES(?,?,?,?)').run(c,a[0],a[1],a[2]);a.slice(3).forEach(s=>T.push([c,...s.split('|')]))}
 let sd=7;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
 const il=db.prepare('INSERT INTO locations(name,short,city,kind) VALUES(?,?,?,?)'),iv=db.prepare('INSERT INTO vendors(name,location_id,phone,pickup,rating) VALUES(?,?,?,?,?)'),
 ii=db.prepare('INSERT INTO items(vendor_id,name,category,type,price_day,deposit,quantity,cond) VALUES(?,?,?,?,?,?,?,?)');
 LOC.forEach((L,li)=>{const lid=il.run(L[0],L[1],L[2],L[3]).lastInsertRowid;
  const V=L[4].split('|').map(x=>{const[n,p]=x.split(':');return iv.run(n,lid,'080'+(10000000+Math.floor(R()*89999999)),p,+(4.4+R()*.6).toFixed(1)).lastInsertRowid});
  const have=new Set(),add=(t,v)=>{if(have.has(v+t[1]))return;have.add(v+t[1]);const f=.85+R()*.3;
   ii.run(v,t[1],t[0],t[2],Math.round(t[3]*f/50)*50,Math.max(500,Math.round(t[4]*f/500)*500),1+Math.floor(R()*3),['Like new','Excellent','Good'][Math.floor(R()*3)])};
  T.forEach((t,i)=>add(t,V[(i+li)%3]));
  for(let k=0;k<40;k++)add(T[Math.floor(R()*T.length)],V[Math.floor(R()*3)])})})();

const app=express();app.use(express.json());app.use(express.static(path.join(__dirname,'public')));
const ACTIVE=`('Requested','Approved','Collected')`,FEE=.08;
const addD=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const peak=(id,a,b)=>{const rows=db.prepare(`SELECT start_date s,end_date e,units u FROM bookings WHERE item_id=? AND status IN ${ACTIVE} AND start_date<=? AND end_date>=?`).all(id,b,a);let m=0;for(let d=a;d<=b;d=addD(d,1))m=Math.max(m,rows.reduce((x,r)=>x+(r.s<=d&&d<=r.e?r.u:0),0));return m};
const days=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5)+1;
const IQ=`SELECT i.*,v.name vendor,v.rating,v.phone,v.pickup,l.short loc,l.city,c.emoji,c.color,c.included FROM items i JOIN vendors v ON v.id=i.vendor_id JOIN locations l ON l.id=v.location_id JOIN categories c ON c.name=i.category`;
const BQ=`SELECT b.*,i.name item,i.deposit,c.emoji,v.id vendor_id,v.name vendor,v.pickup,v.phone FROM bookings b JOIN items i ON i.id=b.item_id JOIN vendors v ON v.id=i.vendor_id JOIN categories c ON c.name=i.category`;

app.get('/api/locations',(_,r)=>r.json(db.prepare(`SELECT l.*,(SELECT COUNT(*) FROM vendors WHERE location_id=l.id) vendors,(SELECT COUNT(*) FROM items i JOIN vendors v ON v.id=i.vendor_id WHERE v.location_id=l.id) gear FROM locations l`).all()));
app.get('/api/meta',(_,r)=>{const t=db.prepare('SELECT DISTINCT category,type FROM items ORDER BY type').all();
 r.json(db.prepare('SELECT * FROM categories').all().map(c=>({...c,types:t.filter(x=>x.category==c.name).map(x=>x.type)})))});
app.get('/api/vendors',(_,r)=>r.json(db.prepare('SELECT v.id,v.name,l.short loc,l.city FROM vendors v JOIN locations l ON l.id=v.location_id ORDER BY l.id,v.id').all()));

app.get('/api/items',(q,r)=>{const{location,category,type,search,from,to,sort,limit=24,offset=0}=q.query,range=from&&to,w=['i.active=1'],p=[];
 if(location){w.push('v.location_id=?');p.push(location)}if(category){w.push('i.category=?');p.push(category)}if(type){w.push('i.type=?');p.push(type)}
 if(search){w.push('(i.name||i.type||i.category||v.name) LIKE ?');p.push('%'+search+'%')}
 const left=range?`i.quantity-(SELECT COALESCE(SUM(b.units),0) FROM bookings b WHERE b.item_id=i.id AND b.status IN ${ACTIVE} AND b.start_date<=? AND b.end_date>=?)`:'i.quantity';
 const sql=`SELECT * FROM (${IQ.replace('SELECT i.*,',`SELECT i.*,${left} left_qty,`)} WHERE ${w.join(' AND ')}) WHERE left_qty>0`,pp=[...(range?[to,from]:[]),...p];
 const ord={price_asc:'price_day ASC',price_desc:'price_day DESC',name:'name'}[sort]||'(id*37)%101,id';
 r.json({total:db.prepare(`SELECT COUNT(*) n FROM (${sql})`).get(...pp).n,items:db.prepare(`${sql} ORDER BY ${ord} LIMIT ? OFFSET ?`).all(...pp,+limit,+offset)})});
app.get('/api/items/:id',(q,r)=>{const i=db.prepare(IQ+' WHERE i.id=?').get(q.params.id);if(!i)return r.status(404).json({error:'Item not found'});i.booked=db.prepare(`SELECT start_date s,end_date e,units u FROM bookings WHERE item_id=? AND status IN ${ACTIVE}`).all(i.id);r.json(i)});

// ---------- accounts and sessions ----------
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
const mkUser=(name,email,pw,role,vid)=>{const s=crypto.randomBytes(8).toString('hex');return db.prepare('INSERT INTO users(name,email,salt,hash,role,vendor_id) VALUES(?,?,?,?,?,?)').run(name,email.toLowerCase(),s,hash(pw,s),role,vid||null).lastInsertRowid};
if(!db.prepare('SELECT 1 FROM users').get())db.transaction(()=>{mkUser('Admin','admin@campusgear.ng','admin123','admin');mkUser('Demo Student','student@campusgear.ng','student123','customer');
 db.prepare('SELECT id,name FROM vendors').all().forEach(v=>mkUser(v.name,`v${v.id}@campusgear.ng`,'staff123','vendor',v.id))})();
const SECRET=process.env.SESSION_SECRET||'campusgear-demo-secret',sig=p=>crypto.createHmac('sha256',SECRET).update(p).digest('hex');
const session=u=>{const p=u+'.'+(Date.now()+7*864e5);return p+'.'+sig(p)};
const pub=u=>({id:u.id,name:u.name,email:u.email,role:u.role,vendor_id:u.vendor_id});
app.use((q,_,n)=>{const t=(q.headers.authorization||'').slice(7).split('.');q.user=null;
 if(t.length==3){const a=Buffer.from(sig(t[0]+'.'+t[1])),b=Buffer.from(t[2]);if(a.length==b.length&&crypto.timingSafeEqual(a,b)&&+t[1]>Date.now())q.user=db.prepare('SELECT * FROM users WHERE id=?').get(+t[0])||null}n()});
const need=(...roles)=>(q,r,n)=>q.user&&(!roles.length||roles.includes(q.user.role))?n():r.status(q.user?403:401).json({error:q.user?'You do not have access to that.':'Please log in first.'});
const owns=(q,vid)=>q.user.role=='admin'||q.user.vendor_id==vid;
const NOPE=r=>r.status(403).json({error:'You do not have access to that.'});

app.post('/api/auth/register',(q,r)=>{const{name,email,password,role,business,location_id,phone,pickup}=q.body;
 if(!name||!email||!password||password.length<6)return r.status(400).json({error:'Enter your name, email and a password of 6+ characters.'});
 if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email.toLowerCase()))return r.status(409).json({error:'That email already has an account. Log in instead.'});
 let vid=null;if(role=='vendor'){if(!business||!location_id)return r.status(400).json({error:'Enter your business name and location.'});
  vid=db.prepare('INSERT INTO vendors(name,location_id,phone,pickup,rating) VALUES(?,?,?,?,5)').run(business,location_id,phone||'',pickup||'Ask vendor').lastInsertRowid}
 const id=mkUser(name,email,password,role=='vendor'?'vendor':'customer',vid);r.json({token:session(id),user:pub(db.prepare('SELECT * FROM users WHERE id=?').get(id))})});
app.post('/api/auth/login',(q,r)=>{const u=db.prepare('SELECT * FROM users WHERE email=?').get(String(q.body.email||'').toLowerCase());
 if(!u||hash(q.body.password||'',u.salt)!==u.hash)return r.status(401).json({error:'Wrong email or password.'});r.json({token:session(u.id),user:pub(u)})});
app.get('/api/auth/me',need(),(q,r)=>r.json(pub(q.user)));

// ---------- listings and stock (vendor staff only) ----------
app.post('/api/items',need('vendor','admin'),(q,r)=>{const b=q.body,vid=q.user.role=='admin'?b.vendor_id:q.user.vendor_id;
 if(!vid||!b.name||!b.category||!b.type||!b.price_day)return r.status(400).json({error:'Fill in name, category, type and price.'});
 const id=db.prepare('INSERT INTO items(vendor_id,name,category,type,price_day,deposit,quantity,cond) VALUES(?,?,?,?,?,?,?,?)').run(vid,b.name,b.category,b.type,+b.price_day,+b.deposit||0,Math.max(1,+b.quantity||1),b.cond||'Excellent').lastInsertRowid;
 db.prepare('INSERT INTO stock_log(item_id,change,note,by_user) VALUES(?,?,?,?)').run(id,Math.max(1,+b.quantity||1),'New listing',q.user.name);r.json({id})});
app.post('/api/items/:id/toggle',need('vendor','admin'),(q,r)=>{const it=db.prepare('SELECT * FROM items WHERE id=?').get(q.params.id);if(!it||!owns(q,it.vendor_id))return NOPE(r);
 db.prepare('UPDATE items SET active=1-active WHERE id=?').run(it.id);r.json({ok:true})});
app.post('/api/items/:id/stock',need('vendor','admin'),(q,r)=>{const it=db.prepare('SELECT * FROM items WHERE id=?').get(q.params.id);if(!it||!owns(q,it.vendor_id))return NOPE(r);
 const{add,price_day,deposit,note}=q.body,qty=it.quantity+(+add||0);if(qty<0)return r.status(400).json({error:'Stock cannot go below zero.'});
 db.prepare('UPDATE items SET quantity=?,price_day=?,deposit=? WHERE id=?').run(qty,+price_day>0?+price_day:it.price_day,deposit===undefined||deposit===''?it.deposit:+deposit,it.id);
 if(+add)db.prepare('INSERT INTO stock_log(item_id,change,note,by_user) VALUES(?,?,?,?)').run(it.id,+add,note||(add>0?'Restock':'Stock removed'),q.user.name);r.json({quantity:qty})});
app.post('/api/vendors/:id/restock-low',need('vendor','admin'),(q,r)=>{if(!owns(q,q.params.id))return NOPE(r);const a=Math.max(1,+q.body.add||1);
 const rows=db.prepare('SELECT id FROM items WHERE vendor_id=? AND quantity<=1').all(q.params.id);
 rows.forEach(x=>{db.prepare('UPDATE items SET quantity=quantity+? WHERE id=?').run(a,x.id);db.prepare('INSERT INTO stock_log(item_id,change,note,by_user) VALUES(?,?,?,?)').run(x.id,a,'Bulk restock',q.user.name)});r.json({restocked:rows.length})});

// ---------- bookings (login required) ----------
app.post('/api/bookings',need(),(q,r)=>{const it=db.prepare('SELECT * FROM items WHERE id=? AND active=1').get(q.body.item_id);if(!it)return r.status(404).json({error:'Item not available.'});
 const n=Math.round(+q.body.days),u=Math.round(+q.body.units||1),from=q.body.from;
 if(!(n>=1&&n<=60))return r.status(400).json({error:'Rent for 1 to 60 days.'});if(!(u>=1))return r.status(400).json({error:'Pick at least 1 unit.'});
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from||''))return r.status(400).json({error:'Pick a start date.'});
 const to=addD(from,n-1);if(u>it.quantity)return r.status(409).json({error:`Only ${it.quantity} unit(s) exist for this item.`});
 if(peak(it.id,from,to)+u>it.quantity)return r.status(409).json({error:'Not enough free units on those dates. Lower the units or change the dates.'});
 const rental=n*u*it.price_day,fee=Math.round(rental*FEE);
 const id=db.prepare('INSERT INTO bookings(item_id,renter_name,renter_email,start_date,end_date,days,units,rental,fee) VALUES(?,?,?,?,?,?,?,?,?)').run(it.id,q.user.name,q.user.email,from,to,n,u,rental,fee).lastInsertRowid;
 r.json({id,days:n,units:u,from,to,rental,fee,deposit:it.deposit*u})});
app.get('/api/bookings',need(),(q,r)=>r.json(db.prepare(BQ+' WHERE b.renter_email=? ORDER BY b.id DESC').all(q.user.email)));
const NEXT={Requested:['Approved','Rejected','Cancelled'],Approved:['Collected','Cancelled'],Collected:['Returned']};
app.post('/api/bookings/:id/status',need(),(q,r)=>{const b=db.prepare(BQ+' WHERE b.id=?').get(q.params.id),s=q.body.status;
 const ok=b&&(NEXT[b.status]||[]).includes(s)&&((q.user.role!='customer'&&owns(q,b.vendor_id))||(b.renter_email==q.user.email&&s=='Cancelled'));
 if(!ok)return r.status(400).json({error:'That change is not allowed.'});db.prepare('UPDATE bookings SET status=? WHERE id=?').run(s,b.id);r.json({ok:true})});

app.get('/api/vendors/:id',need('vendor','admin'),(q,r)=>{if(!owns(q,q.params.id))return NOPE(r);
 const v=db.prepare('SELECT v.*,l.short loc,l.city FROM vendors v JOIN locations l ON l.id=v.location_id WHERE v.id=?').get(q.params.id);if(!v)return r.status(404).json({error:'Vendor not found'});
 const bookings=db.prepare(BQ+' WHERE v.id=? ORDER BY b.id DESC').all(v.id),items=db.prepare('SELECT i.*,c.emoji FROM items i JOIN categories c ON c.name=i.category WHERE vendor_id=? ORDER BY i.category,i.name').all(v.id),
 log=db.prepare('SELECT s.*,i.name FROM stock_log s JOIN items i ON i.id=s.item_id WHERE i.vendor_id=? ORDER BY s.id DESC LIMIT 12').all(v.id);
 r.json({vendor:v,items,bookings,log,stats:{items:items.length,pending:bookings.filter(b=>b.status=='Requested').length,out:bookings.filter(b=>b.status=='Collected').length,earned:bookings.filter(b=>['Collected','Returned'].includes(b.status)).reduce((x,b)=>x+b.rental,0)}})});

app.listen(process.env.PORT||3000,()=>console.log('CampusGear running on http://localhost:'+(process.env.PORT||3000)));
