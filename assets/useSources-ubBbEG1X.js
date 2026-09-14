import{c,r as s}from"./index-o2_CisgM.js";import{a as u,u as o,b as n}from"./tanstack-DHS6UvRm.js";/**
 * @license lucide-react v0.462.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d=c("Calendar",[["path",{d:"M8 2v4",key:"1cmpym"}],["path",{d:"M16 2v4",key:"4m81vk"}],["rect",{width:"18",height:"18",x:"3",y:"4",rx:"2",key:"1hopcy"}],["path",{d:"M3 10h18",key:"8toen8"}]]);/**
 * @license lucide-react v0.462.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=c("Clock",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["polyline",{points:"12 6 12 12 16 14",key:"68esgv"}]]);/**
 * @license lucide-react v0.462.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const h=c("ExternalLink",[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]]),i="id,name,url,fetch_method,section,is_active,fetch_interval,last_fetch,created_at,hide_source,alt_source_name,alt_source_url,assigned_category";function m(e){return u({queryKey:["sources",e],queryFn:async()=>{let r=s.from("sources").select("*").order("created_at",{ascending:!1});const{data:t,error:a}=await r;if(a)throw a;return t||[]}})}function q(e){return u({queryKey:["source",e??"none"],enabled:!!e,staleTime:10*60*1e3,queryFn:async()=>{const{data:r,error:t}=await s.from("sources").select(i).eq("id",e).maybeSingle();if(t)throw t;return r||null}})}function p(){const e=o();return n({mutationFn:async r=>{const{error:t}=await s.from("sources").insert(r);if(t)throw t},onSuccess:()=>e.invalidateQueries({queryKey:["sources"]})})}function _(){const e=o();return n({mutationFn:async({id:r,...t})=>{const{error:a}=await s.from("sources").update(t).eq("id",r);if(a)throw a},onSuccess:()=>e.invalidateQueries({queryKey:["sources"]})})}function k(){const e=o();return n({mutationFn:async({id:r,deleteArticles:t})=>{t?await s.from("articles").delete().eq("source_id",r):await s.from("articles").update({source_id:null}).eq("source_id",r);const{error:a}=await s.from("sources").delete().eq("id",r);if(a)throw a},onSuccess:()=>{e.invalidateQueries({queryKey:["sources"]}),e.invalidateQueries({queryKey:["articles"]})}})}export{d as C,h as E,f as a,m as b,p as c,_ as d,k as e,q as u};
