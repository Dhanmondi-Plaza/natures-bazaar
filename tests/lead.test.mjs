process.env.VERCEL_ENV = 'production'; // Synthetic endpoint, fetch mocked below.
import assert from 'node:assert/strict';
import handler from '../api/lead.js';

const req = body => ({method:'POST',headers:{host:'www.naturesbazaarnyc.com',origin:'https://www.naturesbazaarnyc.com','content-type':'application/json'},body});
const run = async request => {
  let status;
  const res={setHeader(){},status(code){status=code;return this;},json(body){return {status,body};}};
  return handler(request,res);
};

process.env.GHL_WEBHOOK_URL='https://services.leadconnectorhq.com/hooks/test';
let sent;
global.fetch=async (_url,options)=>{sent=JSON.parse(options.body);return {ok:true};};
const valid={name:'  Samira  Khan Rahman  ',email:'test@example.com',phone:'',interest:'Supplier inquiry',message:'  First line.\nSecond line.  ',link:'',page_url:'https://www.naturesbazaarnyc.com/'};
assert.equal((await run(req(valid))).status,200);
assert.equal(sent.brand,'Nature’s Bazaar');
assert.equal(sent.interest,'Supplier inquiry');
assert.equal(sent.name,'Samira  Khan Rahman');
assert.equal(sent.message,'First line.\nSecond line.');
assert.equal(sent.first_name,'Samira');
assert.equal(sent.last_name,'Khan Rahman');
assert.equal(sent.details,sent.message);
assert.equal((await run(req({...valid,name:'Samira',message:''}))).status,200);
assert.equal(sent.first_name,'Samira');
assert.equal(sent.last_name,'');
assert.equal(sent.details,'');
assert.equal((await run(req({...valid,email:'bad'}))).status,400);
assert.equal((await run({...req(valid),headers:{...req(valid).headers,origin:'https://evil.example'}})).status,403);
global.fetch=async()=>({ok:false});
assert.equal((await run(req({...valid,message:'Unconfirmed inquiry'}))).status,502);

