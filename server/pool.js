const { Pool } = require("pg");
if(!process.env.DATABASE_URL) throw new Error("no DATABASE_URL: .env 확인 후 server 폴더에서 npm run dev 실행");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on("error", (err) => { console.error(err); });
module.exports = pool;