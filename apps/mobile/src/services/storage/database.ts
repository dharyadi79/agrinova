import SQLite from 'react-native-sqlite-2';
import { MigrationManager } from './migrations/MigrationManager';
import { CURRENT_DATABASE_VERSION } from './schema/DatabaseSchema';

const DATABASE_NAME = 'agrinova.db';
const DATABASE_SIZE = 200000; // 200MB

let db: SQLite.Database;
let migrationManager: MigrationManager;

/**
 * Initialize the offline-first SQLite database with comprehensive schema
 * Supports domain-driven design with proper migrations and conflict resolution
 */
export const initializeDatabase = async (): Promise<void> => {
  try {
    console.log('🚀 Initializing Agrinova SQLite database...');
    
    // Open database connection
    db = SQLite.openDatabase(
      DATABASE_NAME, 
      CURRENT_DATABASE_VERSION.toString(), 
      'Agrinova Offline Database', 
      DATABASE_SIZE,
      () => {
        console.log('✅ Database opened successfully');
      }, 
      (error) => {
        console.error('❌ Failed to open database:', error);
        throw error;
      }
    );
    
    // Initialize migration manager
    migrationManager = new MigrationManager(db);
    
    // Run schema initialization and migrations
    await migrationManager.initializeSchema();
    
    // Set database pragmas for optimal performance
    await configureDatabasePragmas();
    
    console.log('🎉 Database initialized successfully with offline-first architecture');
  } catch (error) {
    console.error('❌ Failed to initialize database:', error);
    throw error;
  }
};

/**
 * Configure database performance settings (PRAGMA statements)
 */
const configureDatabasePragmas = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.transaction(
      (tx) => {
        // Enable Write-Ahead Logging for better concurrency
        tx.executeSql('PRAGMA journal_mode = WAL;');
        
        // Enable foreign key constraints
        tx.executeSql('PRAGMA foreign_keys = ON;');
        
        // Set synchronous mode to NORMAL for better performance
        tx.executeSql('PRAGMA synchronous = NORMAL;');
        
        // Set cache size to 10MB (negative value = KB)
        tx.executeSql('PRAGMA cache_size = -10000;');
        
        // Enable automatic index creation for optimization
        tx.executeSql('PRAGMA automatic_index = ON;');
        
        // Set temp store to memory for better performance
        tx.executeSql('PRAGMA temp_store = MEMORY;');
      },
      (error) => {
        console.error('❌ Failed to configure database pragmas:', error);
        reject(error);
      },
      () => {
        console.log('✅ Database pragmas configured successfully');
        resolve();
      }
    );
  });
};

/**
 * Get the initialized database instance
 * Throws error if database is not initialized
 */
export const getDatabase = (): SQLite.Database => {
  if (!db) {
    throw new Error('❌ Database not initialized. Call initializeDatabase() first.');
  }
  return db;
};

/**
 * Check if database is initialized
 */
export const isDatabaseInitialized = (): boolean => {
  return db !== undefined && db !== null;
};

/**
 * Execute a SQL query with parameters
 * Provides comprehensive error handling and logging
 */
export const executeQuery = (
  sql: string,
  params: any[] = [],
  options: { logQuery?: boolean; timeout?: number } = {}
): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    const database = getDatabase();
    
    if (options.logQuery) {
      console.log('🔍 Executing SQL:', sql.substring(0, 100) + (sql.length > 100 ? '...' : ''));
      console.log('📊 Parameters:', params);
    }
    
    const startTime = Date.now();
    
    database.transaction((tx) => {
      tx.executeSql(
        sql,
        params,
        (tx, result) => {
          const rows = [];
          for (let i = 0; i < result.rows.length; i++) {
            rows.push(result.rows.item(i));
          }
          
          const executionTime = Date.now() - startTime;
          if (options.logQuery) {
            console.log(`⚡ Query executed in ${executionTime}ms, returned ${rows.length} rows`);
          }
          
          resolve(rows);
        },
        (tx, error) => {
          const executionTime = Date.now() - startTime;
          console.error(`❌ SQL Error (${executionTime}ms):`, {
            error: error.message,
            sql: sql.substring(0, 200),
            params
          });
          reject(error);
          return false;
        }
      );
    });
  });
};

/**
 * Execute multiple SQL statements in a single transaction
 */
export const executeTransaction = (
  statements: Array<{ sql: string; params?: any[] }>
): Promise<any[][]> => {
  return new Promise((resolve, reject) => {
    const database = getDatabase();
    const results: any[][] = [];
    
    database.transaction(
      (tx) => {
        statements.forEach(({ sql, params = [] }, index) => {
          tx.executeSql(
            sql,
            params,
            (tx, result) => {
              const rows = [];
              for (let i = 0; i < result.rows.length; i++) {
                rows.push(result.rows.item(i));
              }
              results[index] = rows;
            },
            (tx, error) => {
              console.error(`SQL Error in statement ${index + 1}:`, error);
              return false; // This will cause the transaction to fail
            }
          );
        });
      },
      (error) => {
        console.error('Transaction failed:', error);
        reject(error);
      },
      () => {
        resolve(results);
      }
    );
  });
};

/**
 * Get database statistics and performance metrics
 */
export const getDatabaseStats = async (): Promise<{
  version: string;
  size: string;
  tableCount: number;
  indexCount: number;
  pragmaSettings: any;
}> => {
  try {
    const database = getDatabase();
    
    // Get schema version
    const versionResult = await executeQuery('SELECT version FROM schema_version WHERE id = 1;');
    const version = versionResult.length > 0 ? versionResult[0].version : 'Unknown';
    
    // Get database size (this is approximate)
    const sizeResult = await executeQuery('PRAGMA page_count; PRAGMA page_size;');
    const pageCount = sizeResult[0]?.page_count || 0;
    const pageSize = sizeResult[1]?.page_size || 0;
    const sizeBytes = pageCount * pageSize;
    const sizeMB = (sizeBytes / (1024 * 1024)).toFixed(2);
    
    // Get table count
    const tableResult = await executeQuery(
      "SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
    );
    const tableCount = tableResult[0]?.count || 0;
    
    // Get index count
    const indexResult = await executeQuery(
      "SELECT COUNT(*) as count FROM sqlite_master WHERE type='index';"
    );
    const indexCount = indexResult[0]?.count || 0;
    
    // Get PRAGMA settings
    const pragmaSettings = {
      journalMode: (await executeQuery('PRAGMA journal_mode;'))[0]?.journal_mode,
      synchronous: (await executeQuery('PRAGMA synchronous;'))[0]?.synchronous,
      foreignKeys: (await executeQuery('PRAGMA foreign_keys;'))[0]?.foreign_keys,
      cacheSize: (await executeQuery('PRAGMA cache_size;'))[0]?.cache_size
    };
    
    return {
      version: version.toString(),
      size: `${sizeMB} MB`,
      tableCount,
      indexCount,
      pragmaSettings
    };
  } catch (error) {
    console.error('Failed to get database stats:', error);
    throw error;
  }
};

/**
 * Close database connection
 */
export const closeDatabase = (): Promise<void> => {
  return new Promise((resolve) => {
    if (db) {
      // SQLite databases are automatically closed when the app terminates
      // react-native-sqlite-2 doesn't provide an explicit close method
      console.log('📕 Database connection will be closed when app terminates');
    }
    resolve();
  });
};

/**
 * Optimize database performance
 */
export const optimizeDatabase = async (): Promise<void> => {
  if (migrationManager) {
    await migrationManager.optimizeDatabase();
  } else {
    console.warn('Migration manager not initialized, cannot optimize database');
  }
};

/**
 * Create database backup
 */
export const createDatabaseBackup = async (): Promise<string> => {
  if (migrationManager) {
    return await migrationManager.createBackup();
  } else {
    throw new Error('Migration manager not initialized, cannot create backup');
  }
};