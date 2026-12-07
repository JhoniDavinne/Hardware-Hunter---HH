import { query } from "../database/connection.ts";
import { TAG_RULES, tagFromInput, type TagRule } from "../ranking/tagRules.ts";

let cache: TagRule[] | null = null;
export function clearTagRuleCache(): void { cache=null; }
export async function listTagRules():Promise<TagRule[]>{if(!cache)cache=await readTagRules();return cache;}
export async function createTagRule(input:string):Promise<{ok:true;rule:TagRule}|{ok:false;status:400|409;error:string}>{
 const rule=tagFromInput(input);if(!rule)return {ok:false,status:400,error:"Informe um nome de tag com até 40 caracteres."};
 const result=await query<{tag:string}>("INSERT INTO tag_rules(tag,keywords) VALUES(?,?) ON CONFLICT(tag) DO NOTHING RETURNING tag",[rule.tag,JSON.stringify(rule.keywords)]);
 if(!result.rows[0])return {ok:false,status:409,error:"Essa tag já existe."};cache=null;return {ok:true,rule};
}
export async function deleteTagRule(tag:string):Promise<boolean>{const result=await query("DELETE FROM tag_rules WHERE tag=?",[tag]);cache=null;return (result.rowCount??0)>0;}
async function readTagRules():Promise<TagRule[]>{
 const {rows}=await query<{tag:string;keywords:string}>("SELECT tag,keywords FROM tag_rules ORDER BY tag");
 if(rows.length===0){for(const rule of TAG_RULES)await query("INSERT INTO tag_rules(tag,keywords) VALUES(?,?) ON CONFLICT(tag) DO NOTHING",[rule.tag,JSON.stringify(rule.keywords)]);return TAG_RULES;}
 return rows.map(row=>({tag:row.tag,keywords:JSON.parse(row.keywords) as string[]}));
}
