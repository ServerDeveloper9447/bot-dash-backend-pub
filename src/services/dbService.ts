import { MongoClient } from "mongodb"

export const db_cli = new MongoClient(process.env.db_uri || '')
export const db = db_cli.db('Primary').collection('Main')
export const authdb = db_cli.db('Primary').collection('Auth')

export const mem_db = new Map()