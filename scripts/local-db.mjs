import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
export function makeDB(){
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON;");
 sql.exec(readFileSync(new URL("../drizzle/0000_game.sql",import.meta.url),"utf8"));
 const db={prepare(query){
  const stmt=sql.prepare(query);let args=[];
  return {bind(...params){args=params;return this;},first(){return stmt.get(...args)??null},all(){return {results:stmt.all(...args)}},run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}}};
 },batch(commands){sql.exec("BEGIN");try{const results=commands.map(c=>c.run());sql.exec("COMMIT");return results}catch(e){sql.exec("ROLLBACK");throw e}}};
 return db;
}
