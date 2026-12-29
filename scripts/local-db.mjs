import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
export function makeDB(){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;");
 for(const migration of ["0000_game.sql","0001_party.sql","0002_cases.sql","0003_feedback.sql","0004_exploration.sql","0005_personal.sql"])sql.exec(readFileSync(new URL("../drizzle/"+migration,import.meta.url),"utf8"));
 const db={prepare(query){
  const stmt=sql.prepare(query);let args=[];
  return {bind(...params){args=params;return this;},first(){return stmt.get(...args)??null},all(){return {results:stmt.all(...args)}},run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}}};
 },batch(commands){sql.exec("BEGIN");try{const results=commands.map(c=>c.run());sql.exec("COMMIT");return results}catch(e){sql.exec("ROLLBACK");throw e}}};
 return db;
}
