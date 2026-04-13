export const parseToken = (auth_header:string | undefined): string|undefined => {
    if(!auth_header) return undefined;
    const [type,token] = auth_header.split(' ')
    return token
}

export const callBot = async (
    path: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' = 'GET',
    body?: object
): Promise<[any,any]> => {
    try {
        const res =  await fetch(`${process.env.gapi_url}${path}`,{
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.bot_token}`
            },
            body: method == 'GET' ? undefined : JSON.stringify(body)
        })

        const data = await res.json()
        return [data,null]
    } catch(err) {
        return [null,err]
    }
}

export const callClient = async (
    path: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' = 'GET',
    body?: object
): Promise<[any,any]> => {
    try {
        const res =  await fetch(`${process.env.bot_internal_api}${path}`,{
            method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: method == 'GET' ? undefined : JSON.stringify(body)
        })

        const data = await res.json()
        return [data,null]
    } catch(err) {
        return [null,err]
    }
}