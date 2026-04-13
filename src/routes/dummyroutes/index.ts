// this file has been censored for the sake of releasing

import { Router } from "express";

const router = Router()

router.get('/credentials.csv', (_, res) => {
    res.set('Content-Disposition', 'attachment; filename="credentials.csv"');
    res.set('Content-Type', 'text/csv');
    res.send(`f*ckyou@fu*kingscrapers.com,fu*kyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\nf*ckyou@f*ckingscrapers.com,f*ckyou69420\n`)
})

router.get('/keys.json', (_, res) => {
    res.send({"token":"f*ck you b*tch"})
})

router.get('/.git/config', (_, res) => {
    res.send(
`
[core]\n
	repositoryformatversion = 0\n
	bare = false\n
	filemode = false\n
	logallrefupdates = true\n
	symlinks = false\n
	ignorecase = true\n
[remote "origin"]\n
	url = https://github.com/f*ckyoub*tch/you-wanna-f*cking-see-the-repo-huh.git\n
	fetch = +refs/heads/*:refs/remotes/origin/*\n
[branch "master"]\n
	remote = origin\n
	merge = refs/heads/master\n
	vscode-merge-base = origin/master\n
	vscode-merge-base = origin/master\n
`)
})

export default router