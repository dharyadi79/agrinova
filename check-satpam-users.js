const { PrismaClient } = require('./apps/api/node_modules/@prisma/client');
const prisma = new PrismaClient();

async function checkUsers() {
  try {
    const satpamUsers = await prisma.user.findMany({
      where: {
        role: 'satpam'
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        companyId: true,
        company: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    
    console.log('Satpam users found:');
    console.log(JSON.stringify(satpamUsers, null, 2));
    
    // Also check all users to find the correct username pattern
    console.log('\n=== All users ===');
    const allUsers = await prisma.user.findMany({
      select: {
        username: true,
        fullName: true,
        role: true
      }
    });
    console.log(JSON.stringify(allUsers, null, 2));
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkUsers();