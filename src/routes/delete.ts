import express from 'express';
import { callBot } from '../utils/api';
import { db } from '../services/dbService';

const router = express.Router()

router.delete('/guilds/:id/features/:featureId', async (req, res) => {
    try {
        const { user } = req;
        const [{ server }, err] = await callBot(`/servers/${req.params.id}`)
        if (err) return res.status(500).send({ status: 500, message: 'Error fetching guild info' });
        if (user.id !== server.ownerId) return res.status(404).send({ status: 404, message: 'Guild not found' });
        const feature = req.params.featureId
        if (feature == 'trustedIds') {
            await db.deleteOne({ id: `trusted_${server.id}` })
        } else if (feature == 'gatekeeper') {
            await db.deleteOne({ id: `gatekeeper_${server.id}` })
        } else if (feature == 'wordfilter') {
            await db.deleteOne({ id: `filter_${server.id}_words` })
        } else if (feature == 'imagefilter') {
            await db.deleteOne({ id: `filter_${server.id}_image` })
        } else if (feature == 'linksfilter') {
            await db.deleteOne({ id: `filter_${server.id}_url` })
        } else if (feature == 'mentionfilter') {
            await db.bulkWrite([
                {
                    deleteOne: {
                        filter: { id: `filter_${server.id}_mentions` }
                    }
                }, {
                    updateOne: {
                        filter: { id: `config_${server.id}` },
                        update: { $unset: { menlim: "" } }
                    }
                }
            ])
        } else if (feature == 'zalgofilter') {
            await db.deleteOne({ id: `filter_${server.id}_zalgo` })
        } else if (feature == 'tickets') {
            await db.deleteOne({ id: `tick_${server.id}` })
        } else {
            return res.status(404).send({ status: 404, message: "Feature not found" })
        }
        res.sendStatus(204)
    } catch (err) {
        console.trace(err)
        res.status(500).send({ status: 500, message: "Database updation failed" })
    }
})

export default router;