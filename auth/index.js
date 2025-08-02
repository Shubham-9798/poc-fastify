export function setConfigureEndPoint(fastify) {

    fastify.post('/login', async (request, reply) => {
        const { username, password } = request.body;

        // validate user credentials (example logic)
        if (username !== 'admin' || password !== 'password') {
            return reply.status(401).send({ message: 'Invalid username or password' });
        }

        // User is authenticated, generate a token
        const token = fastify.jwt.sign({ username });

        return reply.send({ token });
    });

    fastify.get('/protected', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify();  // Verifies the JWT in the request
            } catch (err) {
                reply.send(err);
            }
        }
    }, async (request, reply) => {
        return reply.send({ message: 'This is a protected route!' });
    });

}

