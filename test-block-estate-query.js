const fetch = require('node-fetch');

async function testBlockEstateQuery() {
    const query = `
        query TestBlockEstate {
            blocks {
                id
                nama
                kodeBlok
                division {
                    id
                    nama
                    estate {
                        id
                        nama
                    }
                }
                estate {
                    id
                    nama
                    companyId
                }
            }
        }
    `;

    try {
        console.log('Testing Block estate field query...');
        
        const response = await fetch('http://localhost:8080/graphql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                query: query
            })
        });

        const result = await response.json();
        
        if (result.errors) {
            console.error('GraphQL Errors:', JSON.stringify(result.errors, null, 2));
            return false;
        }

        if (result.data && result.data.blocks) {
            console.log('✅ Success! Estate field is now queryable on Block type');
            console.log(`Found ${result.data.blocks.length} blocks`);
            
            // Show a sample block with estate information
            if (result.data.blocks.length > 0) {
                const sampleBlock = result.data.blocks[0];
                console.log('\nSample Block with Estate:');
                console.log({
                    blockId: sampleBlock.id,
                    blockName: sampleBlock.nama,
                    blockCode: sampleBlock.kodeBlok,
                    divisionEstate: sampleBlock.division.estate,
                    directEstate: sampleBlock.estate
                });
                
                // Verify both estate references point to the same estate
                if (sampleBlock.division.estate.id === sampleBlock.estate.id) {
                    console.log('✅ Verification: Both estate references point to the same estate');
                } else {
                    console.log('❌ Warning: Estate references do not match');
                }
            }
            
            return true;
        } else {
            console.log('❌ No blocks data returned');
            return false;
        }

    } catch (error) {
        console.error('Request Error:', error.message);
        return false;
    }
}

// Run the test
testBlockEstateQuery().then(success => {
    process.exit(success ? 0 : 1);
});