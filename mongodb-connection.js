export async function setUpMongoDbConnection (fastify) {
    const fastifyMongo = await import('@fastify/mongodb');

    fastify.register(fastifyMongo, {
        // force to close the mongodb connection when app stopped
        // the default value is false
        forceClose: false,
        url: 'mongodb://localhost:27017/mydb'
    })
}