// Test script to check database connectivity directly
const { Client } = require('pg');

async function testDatabaseDirectly() {
    const client = new Client({
        user: 'agrinova',
        host: 'localhost',
        database: 'agrinova_go',
        password: 'itBOSS',
        port: 5432,
    });

    try {
        await client.connect();
        console.log('Connected to database successfully');

        // Test 1: Check if TPH table exists and has data
        const countResult = await client.query('SELECT COUNT(*) FROM tph_locations');
        console.log('Total TPH locations in database:', countResult.rows[0].count);

        // Test 2: Check specific block
        const blockTPHResult = await client.query(
            'SELECT * FROM tph_locations WHERE block_id = $1 LIMIT 3', 
            ['8aa6bac9-0790-4d08-abdb-2d92e1fb9311']
        );
        console.log('TPH locations for block A001:', blockTPHResult.rows);

        // Test 3: Check block existence
        const blockResult = await client.query(
            'SELECT id, kode_blok, nama FROM blocks WHERE id = $1', 
            ['8aa6bac9-0790-4d08-abdb-2d92e1fb9311']
        );
        console.log('Block A001 details:', blockResult.rows);

    } catch (error) {
        console.error('Database test failed:', error);
    } finally {
        await client.end();
    }
}

testDatabaseDirectly();
