import express from 'express';
import { Cardboard } from "cardboard.js";
import rateLimit from "express-rate-limit";
import get from "./routes/get";
import patch from "./routes/patch";
import del from "./routes/delete";
import cors from 'cors';
import { readFileSync } from "fs";
import { IncomingHttpHeaders } from "http";
import { callBot, parseToken } from "./utils/api";
import { authdb, db, db_cli, mem_db } from "./services/dbService";
import dummy from './routes/dummyroutes'

export const cb = new Cardboard(process.env.BOT_CLIENT_ID || '',process.env.BOT_CLIENT_SECRET || '')
const rl = rateLimit({
    windowMs: 10*60*1000,
    limit: 1200,
    message:{status:429,message:"Too many requests"}
})
const app = express()
app.set('trust proxy',1)
app.disable('x-powered-by')

app.use((req, _, next) => {
    console.log(`(${process.pid}) [${req.method}] ${req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress} - ${req.url}`)
    next()
})

app.get('/.env', (req, res) => {
    // fuck bots
    res.send(`
BOT_CLIENT_ID=fuck you\n
BOT_CLIENT_SECRET=fuck you\n
BOT_TOKEN=fuck you\n
`)
})

export const featureMap = (id:string, feature:string): string | undefined => {
    let dt = Object.create({})
    dt[`trusted_${id}`] = "trustedIds"
    dt[`gatekeeper_${id}`] = "gatekeeper"
    dt[`filter_${id}_words`] = "wordfilter"
    dt[`filter_${id}_image`] = "imagefilter"
    dt[`filter_${id}_url`] = "linksfilter"
    dt[`filter_${id}_mentions`] = "mentionfilter"
    dt[`tick_${id}`] = "tickets"
    dt[`filter_${id}_zalgo`] = "zalgofilter"

    return dt[feature];
}
db_cli.connect().then(() => {
    console.log("Connected to database")
    app.listen(process.env.PORT || 3000,() => console.log(`Listening on port ${process.env.PORT || 3000} with PID: ${process.pid}`))
}).catch(() => {
    console.log("Failed to connect to database")
    process.exit(1)
})
app.get('/', (req, res) => {
    res.send({status:200,message:"Backend is online.",note:"You can use this api to interact with the bot without entering the dashboard but it is not recommended."})
})

app.get('/security/verify',(req,res) => {
    if(!req.query.code) return res.status(400).send({status:400,message:"No code provided"})
    res.send(`<html>
    <head>
        <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" defer></script>
        <style>
          body {
            background-color: #1b1e1f;
          }
        </style>
    </head>
    <body>
        <div class="cf-turnstile" data-sitekey="${process.env.turnstile_sitekey}" data-callback="callback"></div>
    </body>
    <script>
window.callback = (token) => {
  document.body.innerText = "Waiting for response from server";
    fetch('/security/api/verify?code=${req.query.code}',{
        headers: {
            token
        }
    }).then(async e => {
        const status = e.status
        const json = await e.json()
        if(status == 201) {document.body.innerText = json.message;return;}
        document.body.innerText = json.message
    })
}
        </script>
</html>`)
})
export const turnstile = (secret:string,token:string,cb:any) => {
    const form = new FormData()
    form.append('secret', secret)
    form.append('response', token)
    
    fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form
    }).then(res => res.json())
        .then(json => cb(json))
}
app.get('/security/api/verify',(req,res) => {
    if(!req.query.code) return res.status(400).send({status:400,message:"No code provided"})
    if(!req.headers['token']) return res.status(400).send({status:400,message:"No token provided"})
    turnstile(process.env.turnstile_secret!!,req.headers['token']?.toString()!!,async ({success}:{success?:any} & {}) => {
        if(!success) return res.status(403).send({status:403,message:"Cannot verify user."})
        try {
            const authed = await authdb.findOne({ id: `verify_${req.query.code}` })
            if(!authed) return res.status(500).send({status:500,message:"Misconfigured gatekeeper. Please reconfigure or contact support @ guilded.gg/powerguilds"});
            const verifrole = (await db.findOne({ id: `gatekeeper_${authed?.serverId!!}` }))?.memb_role!!
            const [user,err] = await callBot(`/servers/${authed?.serverId!!}/members/${authed?.userId!!}`)
            if(err) return res.status(500).send({status: 500, message: 'Error fetching user'});
            await authdb.deleteOne({ id: `verify_${req.query.code}` })
            const [result,err1] = await callBot(`/servers/${authed?.serverId!!}/members/${user?.user?.id}/roles/${verifrole}`,'PUT')
            if(err1) return res.status(500).send({status: 500, message: 'Error fetching user'});
            return res.status(201).send({status: 201, message: 'Verified user'})
        } catch(err) {
            console.trace(err)
            return res.status(500).send({status:500,message:"Internal server error"})
        }
    })
})

app.use('/api',cors(/*{
    origin: "*",
    methods: "GET,PUT,PATCH,POST,DELETE,OPTIONS",
    allowedHeaders: [
        'Connection',
        'Host',
        'X-Forwarded-Scheme',
        'X-Forwarded-Proto',
        'X-Forwarded-For',
        'X-Real-IP',
        'Pragma',
        'Cache-Control',
        'Authorization',
        'User-Agent',
        'Accept',
        'Origin',
        'Referer',
        'Accept-Encoding',
        'At-Expiry' // Include your custom header if any
      ]
}*/))
app.use(rl)
app.use(express.json())
app.use(express.urlencoded({extended:true}))
declare global {
    namespace Express {
        interface Request {
            user: {
                id: string,
                name: string
            } & {};
            headers: IncomingHttpHeaders & {
                'At-Expiry': string
            }
        }
    }
}

const allowedContentTypes = ['application/json','application/x-www-form-urlencoded']

app.use('/api',(req,res,next) => {
    if(!req.headers.authorization) {
        res.status(401).send({status: 401, message: 'Unauthorized'})
    } else {
        if(req.method.toLowerCase() == 'patch') {
            if(!allowedContentTypes.includes(req.headers["content-type"]!!)) return res.status(400).send({status: 400, message: 'Invalid content type'})
        }
        if(!parseToken(req.headers.authorization)) return res.status(401).send({status: 401, message: 'Unauthorized'})
        cb.getUserInfo(parseToken(req.headers.authorization)!!)
        .then((user) => {
            req.user = user
            next()
        }).catch(err => {
            console.log(`TOKEN CHECK ERROR: ${err}`)
            res.status(500).send({status: 500, message: 'Error verifying auth token'})
        })
    }
})
const def_wordlist = readFileSync(process.cwd() + '/assets/badwords.txt').toString().split("\n")
app.get('/def_wordlist',(req,res) => {
    res.send({status:200,data:def_wordlist})
})

app.use('/api',get,patch,del)
app.use(dummy)

setInterval(() => {
    mem_db.forEach((val, key) => {
        if(val?.expires_in < Date.now()) mem_db.delete(key)
    })
},60000)