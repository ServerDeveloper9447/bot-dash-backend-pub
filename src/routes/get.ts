import * as express from 'express'
import { featureMap } from '..'
import { callBot, callClient } from '../utils/api'
import { db, mem_db } from '../services/dbService'


const router = express.Router()

router.get('/users/@me',async (req,res) => {
    try {
        const {user} = req
        const dt = await db.find({id:{$in:[`prefix_user_${user.id}`,`user_badges`,`usermodel_${user.id}`,`premium_users`,`usermodeltext_${user.id}`]}}).toArray()
        const privatePrefix = dt.find(x => x.id == `prefix_user_${user.id}`)?.value ?? "Pg!"
        res.send({...user,privatePrefix})
    } catch(err) {
        console.log(`USER INFO ERROR: ${err}`)
        res.status(500).send({status: 500, message: 'Error fetching user info'})
    }
})
  
router.get('/users/@me/guilds',async (req,res) => {
    try {
        const {id} = req.user
        if(mem_db.has(`servers_${req.headers.authorization?.split(" ")[1]}`)) {
            const d = mem_db.get(`servers_${req.headers.authorization?.split(" ")[1]}`)
            if(Date.now() < d?.expires_in) {
                return res.send(d?.servers)
            } else {
                mem_db.delete(`servers_${req.headers.authorization?.split(" ")[1]}`)
            }
        }
        const [{servers},err] = await callBot('/users/@me/servers','GET')
        if(err != null) return res.status(500).send({status: 500, message: 'Error fetching user info'});
        mem_db.set(`servers_${req.headers.authorization?.split(" ")[1]}`,{servers:servers.filter((x:{ownerId:string} & {}) => x.ownerId == id),expires_in:Date.now()+(Number(req.headers?.['at-expiry'])*1000)})
        return res.send(servers.filter((x:{ownerId:string} & {}) => x.ownerId == id))
    } catch(err) {
        console.log(`USER INFO ERROR: ${err}`)
        res.status(500).send({status: 500, message: 'Error fetching user info'})
    }
})

router.get('/guilds/:id',async (req,res) => {
    if(!req.params.id) return res.status(400).send({status: 400, message: 'Missing guild id'})
    try {
        const {user} = req
        const [{server},err] = await callBot(`/servers/${req.params.id}`,'GET')
        if(err != null) return res.status(500).send({status: 500, message: 'Error fetching guild info'});
        if(user.id !== server.ownerId) return res.status(404).send({status: 404, message: 'Guild not found'})
        server.enabledFeatures = []
        const data = await db.find({id:{$in:[`trusted_${server.id}`,`gatekeeper_${server.id}`,`filter_${server.id}_words`,`filter_${server.id}_image`,`filter_${server.id}_url`,`filter_${server.id}_mentions`,`tick_${server.id}`,`filter_${server.id}_zalgo`]}}).toArray()
        data.forEach(x => {
            server.enabledFeatures.push(featureMap(server.id,x.id))
        })
        return res.send(server)
    } catch(err) {
        console.log(`GUILD INFO ERROR: ${err}`)
        res.status(500).send({status: 500, message: 'Error fetching guild info'})
    }
})

router.get('/guilds/:id/settings',async (req,res) => {
    try {
        const {user} = req
        const [{server},err] = await callBot(`/servers/${req.params.id}`,'GET')
        const guild = server
        if(err) return res.status(500).send({status: 500, message: 'Error fetching guild info'});
        if(user.id !== guild.ownerId) return res.status(404).send({status: 404, message: 'Guild not found'})
        const data = await db.find({id:{$in:[`config_${guild.id}`,`prefix_${guild.id}`,`modulest_${guild.id}_fun`,`modulest_${guild.id}_moderation`,`modulest_${guild.id}_anime`,`modulest_${guild.id}_image`,`modulest_${guild.id}_games`]}}).toArray()
        let logchn = data.find(x => x.id == `config_${guild.id}`)?.logchn
        if(logchn) {
            const url = new URL(logchn)
            const [wbdata,err] = await callBot(`/servers/${req.params.id}/webhooks/${url.pathname.split("/")[2]}`)
            logchn = wbdata.webhook.channelId!!
        }
        return res.send({
            muterole: data.find(x => x.id == `config_${guild.id}`)?.muterole,
            logchannel: logchn,
            prefix: data.find(x => x.id == `prefix_${guild.id}`)?.value ?? "Pg!",
            modules: [{
                name: "Fun",
                enabled: data.find(x => x.id == `modulest_${guild.id}_fun`)?.value != false
            },{
                name: "Moderation",
                enabled: data.find(x => x.id == `modulest_${guild.id}_moderation`)?.value != false
            },{
                name: "Anime",
                enabled: data.find(x => x.id == `modulest_${guild.id}_anime`)?.value != false
            },{
                name: "Image",
                enabled: data.find(x => x.id == `modulest_${guild.id}_image`)?.value != false
            },{
                name: "Games",
                enabled: data.find(x => x.id == `modulest_${guild.id}_games`)?.value != false
            }]
        })
    } catch(err) {
        console.log(`GUILD INFO ERROR: ${err}`)
        res.status(500).send({status: 500, message: 'Error fetching guild info'})
    }
})

router.get('/guilds/:id/features/:feature',async (req,res) => {
    if(!req.params.id) return res.status(400).send({status: 400, message: 'Missing guild id'})
    try {
        const {user} = req
        const [{server},err] = await callBot(`/servers/${req.params.id}`,'GET')
        const guild = server
        if(err) return res.status(500).send({status: 500, message: 'Error fetching guild info'});
        if(user.id !== guild.ownerId) return res.status(404).send({status: 404, message: 'Guild not found'})
        const data = await db.find({id:{$in:[`trusted_${guild.id}`,`gatekeeper_${guild.id}`,`filter_${guild.id}_words`,`filter_${guild.id}_image`,`filter_${guild.id}_url`,`filter_${guild.id}_mentions`,`filter_${guild.id}_zalgo`,`tick_${guild.id}`,`config_${guild.id}`]}}).toArray()
        switch(req.params.feature) {
            case "trustedIds":
                res.send({
                    userIds: data.find(x => x.id == `trusted_${guild.id}`)?.users ?? [],
                    roleIds: data.find(x => x.id == `trusted_${guild.id}`)?.roles ?? []
                })
                break;
            case "gatekeeper":
                res.send({
                    memb_role: data.find(x => x.id == `gatekeeper_${guild.id}`)?.memb_role,
                    channel: data.find(x => x.id == `gatekeeper_${guild.id}`)?.channel,
                    min_age: data.find(x => x.id == `gatekeeper_${guild.id}`)?.min_age
                })
                break;
            case "wordfilter":
                res.send({
                    action: data.find(x => x.id == `filter_${guild.id}_words`)?.action ?? "nothing",
                    default_wordlist: "/def_wordlist",
                    addedWords: data.find(x => x.id == `filter_${guild.id}_words`)?.add ?? [],
                    removedWords: data.find(x => x.id == `filter_${guild.id}_words`)?.remove ?? [],
                    def_list_enabled: data.find(x => x.id == `filter_${guild.id}_words`)?.def_list_enabled !== false
                })
                break;
            case "imagefilter":
                res.send({
                    action: data.find(x => x.id == `filter_${guild.id}_image`)?.action ?? "nothing"
                })
                break;
            case "linksfilter":
                res.send({
                    action: data.find(x => x.id == `filter_${guild.id}_url`)?.action ?? "nothing",
                    type: data.find(x => x.id == `filter_${guild.id}_url`)?.type ?? "url",
                    whitelist: data.find(x => x.id == `filter_${guild.id}_url`)?.whitelist ?? [],
                    invites: data.find(x => x.id == `filter_${guild.id}_url`)?.invites ?? []
                })
                break;
            case "mentionfilter":
                res.send({
                    action: data.find(x => x.id == `filter_${guild.id}_mentions`)?.action ?? "nothing",
                    limit: data.find(x => x.id == `config_${guild.id}`)?.menlim
                })
                break;
            case "zalgofilter":
                res.send({
                    action: data.find(x => x.id == `filter_${guild.id}_zalgo`)?.action ?? "nothing"
                })
                break;
            case "tickets":
                res.send({
                    category: data.find(x => x.id == `tick_${guild.id}`)?.value,
                    max_uticks: data.find(x => x.id == `tick_${guild.id}`)?.maxu,
                    max_sticks: data.find(x => x.id == `tick_${guild.id}`)?.maxs
                })
                break;
            case "commands":
                const [commands,err] = await callClient('/commands','GET')
                if(err) return res.status(500).send({status: 500, message: 'Error fetching command list'});
                const statuses = await db.find({id:{$in:commands.map((x:{name:string} & {}) => `commandst_${guild.id}_${x.name}`)}}).toArray()
                res.send(commands.map((command:{name:string,description:string, canbedisabled?: boolean} & {}) => ({
                    name: command.name,
                    description: command?.description,
                    enabled: statuses.find(x => x.id == `commandst_${guild.id}_${command.name}`)?.value != false,
                    canDisable: command?.canbedisabled != false
                })))
                break;
            default:
                res.status(404).send({status:404,message:"Feature not found"})
        }
    } catch(err) {
        console.log(`GUILD INFO ERROR: ${err}`)
        res.status(500).send({status: 500, message: 'Error fetching guild info'})
    }
})

router.get('/guilds/:id/roles',async (req,res) => {
    try {
        const [{roles},err] = await callBot(`/servers/${req.params.id}/roles`)
        if(err) return res.status(500).send({status: 500, message: 'Error fetching guild roles'});
        res.send(roles)
    } catch(err) {
        console.log(`GUILD INFO ERROR: ${err}`)
        res.status(500).send({status: 500, message: 'Error fetching guild roles'})
    }
})

export default router;