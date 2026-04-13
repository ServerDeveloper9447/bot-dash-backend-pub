import { z } from "zod";
import express from 'express';
import { WebhookClient } from "@guildedjs/api";
import { db } from "../services/dbService";
import { callBot, callClient } from "../utils/api";

const router = express.Router()


router.patch('/users/@me/settings', async (req, res) => {
    const schema = z.object({
        prefix: z.string().optional()
    })
    try {
        schema.parse(req.body)
    } catch (err) {
        return res.status(400).send(err)
    }
    try {
        const { user } = req
        const { prefix } = req.body
        const premium = (await db.findOne({ id: `premium_users` }))?.includes(user.id)

        if (prefix?.length > 20) return res.send({ status: 400, message: "Cannot set prefix longer than 20 characters" })
        if (prefix) {
            await db.updateOne({ id: `prefix_user_${user.id}` }, {
                $set: { value: prefix }
            }, { upsert: true })
        }
        res.send({ status: 200, message: "Successfully updated user settings" })
    } catch (err) {
        console.trace(err)
        res.status(500).send({ status: 500, message: "Internal server error" })
    }
})

router.patch('/guilds/:id/settings', async (req, res) => {
    const schema = z.object({
        prefix: z.string().optional(),
        logchannel: z.string().optional().refine(val => {
            if (!val) return true;
            const uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i
            return uuidRegex.test(val)
        }),
        muterole: z.string().optional().refine(val => {
            if (!val) return true;
            return !isNaN(Number(val))
        }, {
            message: "Mute role id must be a number"
        }),
        ignuser: z.array(z.string()).optional(),
        ignrole: z.array(z.number().positive()).or(z.array(z.string())).optional().transform(val => !val ? [] : val?.map(Number)),
        ignchn: z.array(z.string()).optional().refine(val => {
            if (!val) return true;
            const uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i
            return val.every(id => uuidRegex.test(id))
        }, {
            message: "Invalid channel id format"
        }),
        igngrp: z.array(z.string()).optional()
    })
    try {
        const { user } = req
        const { prefix, logchannel, muterole, ignchn, igngrp, ignrole, ignuser } = schema.parse(req.body)
        const [{ server }, err] = await callBot(`/servers/${req.params.id}`)
        if (err) return res.send({ status: 500, message: "Internal Server Error" });
        if (user.id !== server.ownerId) return res.send({ status: 404, message: "Guild not found" });
        if (prefix) {
            if (!prefix) {
                await db.updateOne({ id: `prefix_${server.id}` }, { $unset: { value: "" } })
                return res.send({ status: 200, message: "Prefix reset to default" })
            }
            if (prefix?.length > 20) return res.send({ status: 400, message: "Cannot set prefix longer than 20 characters" });
            await db.updateOne({ id: `prefix_${server.id}` }, {
                $set: {
                    value: prefix
                }
            }, { upsert: true })
        }
        if (muterole) {
            if (!muterole) {
                await db.updateOne({ id: `config_${server.id}` }, { $unset: { muterole: "" } })
                return res.send({ status: 200, message: "Mute role cleared" })
            }
            const [{ role }, err] = await callBot(`/servers/${server.id}/roles/${muterole}`)
            if (err) return res.status(500).send({ status: 500, message: "Internal server error" });
            await db.updateOne({ id: `config_${server.id}` }, { $set: { muterole: Number(role.id) } }, { upsert: true })
            res.send({ status: 200, message: "Mute role updated" })
        }
        if (logchannel) {
            if (!logchannel) {
                await db.updateOne({ id: `config_${server.id}` }, { $unset: { logchn: "" } })
                return res.send({ status: 200, message: "Log channel cleared" })
            }
            const [{ channel }, err] = await callBot(`/channels/${logchannel}`)
            if (err) return res.send({ status: 404, message: "Cannot find channel" })
            if (channel.id !== server.id) return res.send({ status: 404, message: "Cannot find channel in the server" });
            callBot(`/servers/${server.id}/webhooks`, 'POST', {
                name: "PG Logs",
                channelId: channel.id
            }).then(([{ webhook }, err]) => {
                if (err) return res.status(500).send({ status: 500, message: "Internal server error" });
                const hookurl = `https://media.guilded.gg/webhooks/${webhook.id}/${!(webhook.token) ? "" : webhook.token}`
                const hook = new WebhookClient(hookurl)
                hook.send('', [{ title: "All Set!", description: "This channel has been set as the logs channel for this server." }])
                    .then(async () => {
                        await db.updateOne({ id: `config_${server.id}` }, { $set: { logchn: hookurl } }, { upsert: true })
                        res.send({ status: 200, message: "Log channel updated" })
                    }).catch(err => {
                        console.trace(err)
                        return res.status(500).send({ status: 500, message: "Internal server error" })
                    })
            }).catch(err => {
                console.trace(err)
                return res.status(500).send({ status: 500, message: "Internal server error" })
            })
        }
        if (ignchn) {
            if (!ignchn || ignchn?.length == 0) {
                await db.updateOne({ id: `config_${server.id}` }, { $unset: { ignchn: "" } })
                return res.send({ status: 200, message: "Ignored channels cleared" });
            }
            await db.updateOne({ id: `config_${server.id}` }, { $set: { ignchn } }, { upsert: true })
            res.send({ status: 200, message: "Ignored channels updated" })
        }
        if (igngrp) {
            if (!igngrp || igngrp?.length == 0) {
                await db.updateOne({ id: `config_${server.id}` }, { $unset: { igngrp: "" } })
                return res.send({ status: 200, message: "Ignored groups cleared" });
            }
            await db.updateOne({ id: `config_${server.id}` }, { $set: { igngrp } }, { upsert: true })
            res.send({ status: 200, message: "Ignored groups updated" })
        }
        if (ignrole) {
            if (!ignrole || ignrole?.length == 0) {
                await db.updateOne({ id: `config_${server.id}` }, { $unset: { ignrole: "" } })
                return res.send({ status: 200, message: "Ignored roles cleared" });
            }
            await db.updateOne({ id: `config_${server.id}` }, { $set: { ignrole } }, { upsert: true })
            res.send({ status: 200, message: "Ignored roles updated" })
        }
        if (ignuser) {
            if (!ignuser || ignuser?.length == 0) {
                await db.updateOne({ id: `config_${server.id}` }, { $unset: { ignuser: "" } })
                return res.send({ status: 200, message: "Ignored users cleared" });
            }
            await db.updateOne({ id: `config_${server.id}` }, { $set: { ignuser } }, { upsert: true })
            res.send({ status: 200, message: "Ignored users updated" })
        }
    } catch (err) {
        console.trace(err)
        res.status(500).send({ status: 500, message: "Internal Server Error" })
    }
})
const mapToKey = (id: string, module: string): string | undefined => {
    const dt: { [key: string]: string } = {
        "Fun": `modulest_${id}_fun`,
        "Moderation": `modulest_${id}_moderation`,
        "Anime": `modulest_${id}_anime`,
        "Image": `modulest_${id}_image`,
        "Games": `modulest_${id}_games`
    }

    return dt[module];
}
router.patch('/guilds/:id/modules', async (req, res) => {
    const schema = z.object({
        name: z.string(),
        enabled: z.boolean()
    })
    try {
        const { user } = req
        const { name, enabled } = schema.parse(req.body)
        const [{ server }, err] = await callBot(`/servers/${req.params.id}`)
        if (err) return res.send({ status: 500, message: "Internal Server Error" });
        if (user.id !== server.ownerId) return res.send({ status: 404, message: "Guild not found" });
        const key = mapToKey(server.id, name)
        if (!key) return res.send({ status: 404, message: "Module not found" });
        if (req.body.enabled == true) {
            await db.deleteOne({ id: key })
        } else {
            await db.updateOne({ id: key }, { $set: { value: enabled } }, { upsert: true })
        }
        res.send({ status: 200, message: "Module status updated" });
    } catch (err) {
        console.trace(err)
        res.status(500).send({ status: 500, message: "Internal Server Error" })
    }
})

export const schemas = {
    trustedIds: z.object({
        userIds: z.array(z.string()).max(15, "Cannot have more than 15 trusted users").optional(),
        roleIds: z.array(z.number().positive()).max(10, "Cannot have more than 10 trusted roles").optional()
    }),
    gatekeeper: z.object({
        memb_role: z.number().positive(),
        channel: z.string().uuid().optional(),
        min_age: z.string().optional().refine((val) => {
            if (!val) return true;

            const validUnits = ['h', 'm', 'd', 'y'];
            const unit = val.slice(-1);
            const value = val.slice(0, -1);

            if (!validUnits.includes(unit)) {
                return false;
            }

            const parsedValue = parseInt(value, 10);
            return !isNaN(parsedValue) && parsedValue > 0;
        }, {
            message: 'Invalid time format. Please use a positive integer followed by one of the units: h, m, d, y',
        }).transform(time => {
            if (!time) return null;
            const currentTime = new Date();
            const minDate = new Date('2017-03-18');

            const unit = time.slice(-1);
            const value = parseInt(time.slice(0, -1));

            let multiplier = 1;
            if (unit === 'm') {
                multiplier = 60 * 1000;
            } else if (unit === 'y') {
                multiplier = 365 * 24 * 60 * 60 * 1000; // approximating a year to 365 days
            } else if (unit === 'd') {
                multiplier = 24 * 60 * 60 * 1000;
            } else if (unit === 'h') {
                multiplier = 60 * 60 * 1000;
            }

            const timeInMs = value * multiplier;
            const parsedTime = currentTime.getTime() - timeInMs;

            if (parsedTime < minDate.getTime()) {
                return NaN;
            }

            return parsedTime;
        }).refine(val => {
            if (!val) return true;
            return !isNaN(Number(val))
        }, { message: "Time must be after March 18, 2017" }),

    }),
    wordfilter: z.object({
        action: z.string().refine((val) => {
            return ['nothing', 'ban', 'kick', 'warn', 'mute'].includes(val)
        }),
        addedwords: z.array(z.string()).or(z.array(z.any())).optional(),
        removedwords: z.array(z.string()).or(z.array(z.any())).optional(),
        def_list_enabled: z.boolean()
    }),
    imagefilter: z.object({
        action: z.string().refine((val) => {
            return ['nothing', 'ban', 'kick', 'warn', 'mute'].includes(val)
        })
    }),
    linksfilter: z.object({
        type: z.string().refine((val) => {
            return ['url', 'invite'].includes(val)
        }),
        whitelist: z.array(z.string()).optional(),
        action: z.string().refine((val) => {
            return ['nothing', 'ban', 'kick', 'warn', 'mute'].includes(val)
        }),
        invites: z.array(z.string()).optional()
    }),
    mentionfilter: z.object({
        action: z.string().refine((val) => {
            return ['ban', 'kick', 'warn', 'mute'].includes(val)
        }),
        limit: z.number().positive()
    }),
    zalgofilter: z.object({
        action: z.string().refine((val) => {
            return ['nothing', 'ban', 'kick', 'warn', 'mute'].includes(val)
        })
    }),
    tickets: z.object({
    category: z.number().positive(),
    max_uticks: z.number().positive().optional(),
        max_sticks: z.number().positive().optional()
    }),
    commands: z.object({
        name: z.string(),
        enabled: z.boolean()
    })
}

router.patch('/guilds/:id/features/:feature', async (req, res) => {
    try {
        const { user } = req
        const [{ server }, err] = await callBot(`/servers/${req.params.id}`)
        if (err) return res.send({ status: 500, message: "Internal Server Error" });
        if (user.id !== server.ownerId) return res.send({ status: 404, message: "Guild not found" });
        const feature = req.params.feature
        if (feature == 'trustedIds') {
            const { userIds, roleIds } = schemas.trustedIds.parse(req.body)
            if (userIds?.length == 0 && roleIds?.length == 0) {
                return res.status(400).send({ status: 400, message: "Both cannot be empty arrays." })
            }
            await db.updateOne({ id: `trusted_${server.id}` }, { $set: { users: userIds, roles: roleIds } }, { upsert: true })
            res.send({ userIds, roleIds })
        } else if (feature == 'gatekeeper') {
            const { channel, memb_role, min_age } = schemas.gatekeeper.parse(req.body)
            await db.updateOne({ id: `gatekeeper_${server.id}` }, {
                $set: { memb_role, channel: channel ?? null, min_age: min_age ?? null }
            }, { upsert: true })
            res.send({ channel, memb_role, min_age });
        } else if (feature == 'wordfilter') {
            const { action, addedwords, removedwords, def_list_enabled } = schemas.wordfilter.parse(req.body)
            if (addedwords?.length == 0 && removedwords?.length == 0 && def_list_enabled !== true) return res.status(403).send({ status: 403, message: "Please terminate instead" });
            await db.updateOne({ id: `filter_${server.id}_words` }, {
                $set: {
                    action,
                    add: addedwords?.length == 0 ? [] : addedwords,
                    remove: removedwords?.length == 0 ? [] : removedwords,
                    def_list_enabled
                }
            }, { upsert: true })
            res.send({ action, addedwords, removedwords, def_list_enabled })
        } else if (feature == 'imagefilter') {
            const { action } = schemas.imagefilter.parse(req.body)
            await db.updateOne({ id: `filter_${server.id}_image` }, {
                $set: {
                    action
                }
            }, { upsert: true })
            res.send({action})
        } else if (feature == 'linksfilter') {
            const { type, whitelist, action, invites } = schemas.linksfilter.parse(req.body)
            await db.updateOne({ id: `filter_${server.id}_url` }, {
                $set: {
                    action,
                    type,
                    whitelist,
                    invites
                }
            }, { upsert: true })
            res.send({ type, whitelist, action, invites })
        } else if (feature == 'mentionfilter') {
            const { action, limit } = schemas.mentionfilter.parse(req.body)
            await db.bulkWrite([
                {
                    updateOne: {
                        filter: { id: `filter_${server.id}_mentions` },
                        update: { $set: { action } },
                        upsert: true
                    }
                }, {
                    updateOne: {
                        filter: { id: `config_${server.id}` },
                        update: { $set: { menlim: limit } },
                        upsert: true
                    }
                }
            ])
            res.send({ action, limit })
        } else if (feature == 'zalgofilter') {
            const {action} = schemas.zalgofilter.parse(req.body)
            await db.updateOne({id:`filter_${server.id}_zalgo`},{
                $set: {
                    action
                }
            },{upsert:true})
            res.send({action})
        } else if (feature == 'tickets') {
            const { category, max_uticks, max_sticks } = schemas.tickets.parse(req.body)
            await db.updateOne({ id: `tick_${server.id}` }, {
                $set: {
                    value: category,
                    maxu: max_uticks,
                    maxs: max_sticks
                }
            }, { upsert: true })
            res.send({ category, max_uticks, max_sticks })
        } else if (feature == 'commands') {
            const { name, enabled } = schemas.commands.parse(req.body)
            const [commands, err] = await callClient('/commands')
            if (err) return res.status(500).send({ status: 500, message: 'Error fetching command list' });
            if (!commands.find((x: { name: string } & {}) => x.name == name)) return res.status(404).send({ status: 404, message: 'Command not found' });
            if (enabled == true) {
                await db.deleteOne({ id: `commandst_${server.id}_${name}` })
            } else {
                await db.updateOne({ id: `commandst_${server.id}_${name}` }, { $set: { value: false } }, { upsert: true })
            }
            res.send({ name, enabled })
        } else {
            res.status(404).send({ status: 404, message: "Feature not found" })
        }
    } catch (err) {
        console.trace(err)
        res.status(500).send({ status: 500, message: "Internal Server Error" })
    }
})



export default router;