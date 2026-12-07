import type { Advertisement, RunMetrics, RunStatus, SearchProgress, SearchRun, SeenStatus } from "@shared/types";
import { query } from "../database/connection.ts";
import { mapAd, seenFlag, seenStatusFromFlag, type AdRow } from "./advertisements.ts";

const EMPTY_PROGRESS: SearchProgress = { currentCategory:null,currentPage:0,totalPages:0,targetCount:0,adsCollected:0,newAds:0,duplicates:0,errors:0,urls:[],message:null };

export async function createRun(savedSearchId:number|null,targetCount:number):Promise<number>{
 const progress={...EMPTY_PROGRESS,targetCount};
 const {rows}=await query<{id:number}>(`INSERT INTO search_runs(saved_search_id,started_at,status,pages_requested,pages_completed,ads_found,new_ads,duplicates,errors,progress)
 VALUES(?,?,'running',?,0,0,0,0,0,?) RETURNING id`,[savedSearchId,new Date().toISOString(),0,JSON.stringify(progress)]);
 return rows[0].id;
}
export async function getRunStatus(id:number):Promise<RunStatus|undefined>{const {rows}=await query<{status:RunStatus}>("SELECT status FROM search_runs WHERE id=?",[id]);return rows[0]?.status;}
export async function updateRunProgress(id:number,progress:SearchProgress):Promise<void>{await query(`UPDATE search_runs SET pages_completed=?,ads_found=?,new_ads=?,duplicates=?,errors=?,progress=?,message=? WHERE id=? AND status='running'`,[progress.currentPage,progress.adsCollected,progress.newAds,progress.duplicates,progress.errors,JSON.stringify(progress),progress.message,id]);}
export async function linkRunAd(runId:number,advertisementId:number,seenStatus:SeenStatus,score:number):Promise<void>{await query(`INSERT INTO search_run_ads(run_id,advertisement_id,is_new,score) VALUES(?,?,?,?) ON CONFLICT(run_id,advertisement_id) DO UPDATE SET is_new=EXCLUDED.is_new,score=EXCLUDED.score`,[runId,advertisementId,seenFlag(seenStatus),score]);}
export async function finishRun(id:number,status:Exclude<RunStatus,"running">,metrics:RunMetrics|null,message:string|null):Promise<void>{await query(`UPDATE search_runs SET status=?,finished_at=?,metrics=?,message=? WHERE id=? AND status='running'`,[status,new Date().toISOString(),metrics?JSON.stringify(metrics):null,message,id]);}
export async function cancelRun(id:number):Promise<boolean>{const result=await query(`UPDATE search_runs SET status='cancelled',finished_at=?,message=? WHERE id=? AND status='running'`,[new Date().toISOString(),"Busca cancelada.",id]);return (result.rowCount??0)>0;}
export async function latestRunId():Promise<number|null>{const {rows}=await query<{id:number}>("SELECT id FROM search_runs ORDER BY id DESC LIMIT 1");return rows[0]?.id??null;}
export async function getRun(id:number):Promise<{run:SearchRun;advertisements:Advertisement[]}|undefined>{
 const runResult=await query<RunRow>("SELECT * FROM search_runs WHERE id=?",[id]);const row=runResult.rows[0];if(!row)return undefined;
 const {rows}=await query<AdRow>(`SELECT a.*,s.is_new,CASE WHEN f.id IS NULL THEN 0 ELSE 1 END AS favorite FROM search_run_ads s
 JOIN advertisements a ON a.id=s.advertisement_id LEFT JOIN favorites f ON f.advertisement_id=a.id WHERE s.run_id=? ORDER BY s.score DESC`,[id]);
 return {run:mapRun(row),advertisements:rows.map(ad=>mapAd(ad,seenStatusFromFlag(ad.is_new)))};
}
interface RunRow{id:number;saved_search_id:number|null;started_at:string;finished_at:string|null;status:RunStatus;pages_requested:number;pages_completed:number;ads_found:number;new_ads:number;duplicates:number;errors:number;progress:string|null;metrics:string|null;message:string|null;}
function mapRun(row:RunRow):SearchRun{return {id:row.id,savedSearchId:row.saved_search_id,startedAt:row.started_at,finishedAt:row.finished_at,status:row.status,progress:parseJson(row.progress,{...EMPTY_PROGRESS,totalPages:row.pages_requested,currentPage:row.pages_completed,adsCollected:row.ads_found,newAds:row.new_ads,duplicates:row.duplicates,errors:row.errors,message:row.message}),metrics:parseJson<RunMetrics|null>(row.metrics,null),message:row.message};}
function parseJson<T>(value:string|null,fallback:T):T{if(!value)return fallback;try{return JSON.parse(value) as T;}catch{return fallback;}}
