// Test GraphQL blocks query with authentication
async function testBlocksQuery() {
    console.log('Testing blocks query with cookie-based authentication...');
    
    // First login to establish session
    const loginResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        credentials: 'include', // Important for cookies
        body: JSON.stringify({
            query: `
                mutation {
                    webLogin(input: {
                        identifier: "mandor"
                        password: "demo123"
                    }) {
                        success
                        message
                        user {
                            id
                            username
                            role
                        }
                        companies {
                            id
                            nama
                        }
                        sessionId
                    }
                }
            `
        })
    });
    
    const loginData = await loginResponse.json();
    console.log('Login response:', JSON.stringify(loginData, null, 2));
    
    // Check the Set-Cookie headers
    const setCookieHeaders = loginResponse.headers.get('set-cookie');
    console.log('Set-Cookie headers:', setCookieHeaders);
    
    // Extract the auth-session cookie value
    let authSessionCookie = '';
    if (setCookieHeaders) {
        const cookies = setCookieHeaders.split(', ');
        for (const cookie of cookies) {
            if (cookie.startsWith('auth-session=')) {
                authSessionCookie = cookie.split(';')[0]; // Get just the name=value part
                break;
            }
        }
    }
    console.log('Extracted auth-session cookie:', authSessionCookie);
    
    if (loginData.errors) {
        console.error('Login failed:', loginData.errors);
        return;
    }
    
    if (!loginData.data.webLogin.success) {
        console.error('Login unsuccessful:', loginData.data.webLogin.message);
        return;
    }
    
    console.log('Login successful! Testing me query first...');
    
    // Test me query first to check if authentication context works
    const meResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': authSessionCookie,
        },
        credentials: 'include',
        body: JSON.stringify({
            query: `
                query {
                    me {
                        id
                        username
                        role
                        nama
                    }
                }
            `
        })
    });
    
    const meData = await meResponse.json();
    console.log('Me query response:', JSON.stringify(meData, null, 2));
    
    console.log('\nTesting myAssignments query...');
    
    // Now test myAssignments query with cookies
    const assignmentsResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': authSessionCookie,
        },
        credentials: 'include', // Important for cookies
        body: JSON.stringify({
            query: `
                query {
                    myAssignments {
                        divisions {
                            id
                            nama
                            kode
                            estate {
                                id
                                nama
                            }
                            blocks {
                                id
                                kodeBlok
                                nama
                                luasHa
                                jenisTanaman
                                tahunTanam
                            }
                        }
                    }
                }
            `
        })
    });
    
    const assignmentsData = await assignmentsResponse.json();
    console.log('My assignments query response:', JSON.stringify(assignmentsData, null, 2));
    
    // Also test the general blocks query to see if blocks exist
    console.log('\nTesting general blocks query...');
    const blocksResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': authSessionCookie,
        },
        credentials: 'include',
        body: JSON.stringify({
            query: `
                query {
                    blocks {
                        id
                        kodeBlok
                        nama
                        luasHa
                        divisionId
                        division {
                            id
                            nama
                            estate {
                                id
                                nama
                            }
                        }
                    }
                }
            `
        })
    });
    
    const blocksData = await blocksResponse.json();
    console.log('General blocks query response:', JSON.stringify(blocksData, null, 2));
}

testBlocksQuery().catch(console.error);