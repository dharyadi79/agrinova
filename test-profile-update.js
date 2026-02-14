// Test script for profile update functionality
// This will be run in browser console after logging in

async function testProfileUpdate() {
  console.log('🧪 Testing profile update functionality...');
  
  try {
    // Get current user data first
    const response = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Include cookies
      body: JSON.stringify({
        query: `
          query Me {
            me {
              id
              username
              nama
              email
              role
              companyId
              company {
                id
                nama
                status
              }
              createdAt
              updatedAt
            }
          }
        `
      })
    });
    
    const currentUserData = await response.json();
    console.log('✅ Current user data:', currentUserData);
    
    if (currentUserData.errors) {
      console.error('❌ Error fetching current user:', currentUserData.errors);
      return;
    }
    
    if (!currentUserData.data?.me) {
      console.error('❌ No user data returned - are you logged in?');
      return;
    }
    
    const currentUser = currentUserData.data.me;
    
    // Test profile update
    const updateResponse = await fetch('http://localhost:8080/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include', // Include cookies
      body: JSON.stringify({
        query: `
          mutation UpdateProfile($input: UpdateUserInput!) {
            updateUser(input: $input) {
              id
              username
              nama
              email
              role
              companyId
              company {
                id
                nama
                status
              }
              createdAt
              updatedAt
            }
          }
        `,
        variables: {
          input: {
            id: currentUser.id,
            nama: currentUser.nama + ' (Updated)',
            email: currentUser.email
          }
        }
      })
    });
    
    const updateData = await updateResponse.json();
    console.log('✅ Profile update response:', updateData);
    
    if (updateData.errors) {
      console.error('❌ Profile update failed:', updateData.errors);
      return;
    }
    
    if (updateData.data?.updateUser) {
      console.log('✅ Profile updated successfully!');
      console.log('📝 Updated user:', updateData.data.updateUser);
      
      // Test password change (commented out to avoid actual password change)
      /*
      console.log('🧪 Testing password change...');
      const passwordResponse = await fetch('http://localhost:8080/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Include cookies
        body: JSON.stringify({
          query: `
            mutation ChangePassword($input: ChangePasswordInput!) {
              changePassword(input: $input)
            }
          `,
          variables: {
            input: {
              currentPassword: 'current_password_here',
              newPassword: 'new_password_here',
              confirmPassword: 'new_password_here',
              logoutOtherDevices: false
            }
          }
        })
      });
      
      const passwordData = await passwordResponse.json();
      console.log('✅ Password change response:', passwordData);
      */
      
    } else {
      console.error('❌ No updated user data returned');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testProfileUpdate();