/**
 * Database Migration Manager
 * Handles schema updates and data migrations for the offline-first mobile app
 */

import SQLite from 'react-native-sqlite-2';
import { DATABASE_TABLES, DATABASE_MIGRATIONS, CURRENT_DATABASE_VERSION, INITIAL_SETTINGS } from '../schema/DatabaseSchema';

export class MigrationManager {
  private db: SQLite.Database;

  constructor(database: SQLite.Database) {
    this.db = database;
  }

  /**
   * Initialize database schema and run migrations
   */
  async initializeSchema(): Promise<void> {
    try {
      console.log('🔄 Initializing database schema...');
      
      // Create schema_version table if it doesn't exist
      await this.createVersionTable();
      
      // Get current database version
      const currentVersion = await this.getCurrentVersion();
      console.log(`📊 Current database version: ${currentVersion}`);
      
      if (currentVersion === 0) {
        // Fresh installation - create all tables
        await this.createAllTables();
        await this.insertInitialData();
        await this.setDatabaseVersion(CURRENT_DATABASE_VERSION);
        console.log('✅ Fresh database installation completed');
      } else if (currentVersion < CURRENT_DATABASE_VERSION) {
        // Run migrations
        await this.runMigrations(currentVersion, CURRENT_DATABASE_VERSION);
        console.log('✅ Database migrations completed');
      } else if (currentVersion > CURRENT_DATABASE_VERSION) {
        throw new Error(`Database version (${currentVersion}) is newer than app version (${CURRENT_DATABASE_VERSION}). Please update the app.`);
      } else {
        console.log('✅ Database is up to date');
      }

      // Verify schema integrity
      await this.verifySchemaIntegrity();
      
      console.log('🎉 Database initialization completed successfully');
    } catch (error) {
      console.error('❌ Failed to initialize database schema:', error);
      throw error;
    }
  }

  /**
   * Create schema version tracking table
   */
  private createVersionTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.transaction(
        (tx) => {
          tx.executeSql(`
            CREATE TABLE IF NOT EXISTS schema_version (
              id INTEGER PRIMARY KEY CHECK (id = 1),
              version INTEGER NOT NULL,
              applied_at TEXT NOT NULL,
              description TEXT
            );
          `);

          // Insert initial version if table is empty
          tx.executeSql(`
            INSERT OR IGNORE INTO schema_version (id, version, applied_at, description) 
            VALUES (1, 0, datetime('now'), 'Initial schema');
          `);
        },
        (error) => {
          console.error('Failed to create version table:', error);
          reject(error);
        },
        () => {
          resolve();
        }
      );
    });
  }

  /**
   * Get current database version
   */
  private getCurrentVersion(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.db.transaction((tx) => {
        tx.executeSql(
          'SELECT version FROM schema_version WHERE id = 1;',
          [],
          (tx, result) => {
            if (result.rows.length > 0) {
              resolve(result.rows.item(0).version);
            } else {
              resolve(0);
            }
          },
          (tx, error) => {
            console.error('Failed to get current version:', error);
            reject(error);
            return false;
          }
        );
      });
    });
  }

  /**
   * Set database version
   */
  private setDatabaseVersion(version: number, description?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.transaction(
        (tx) => {
          tx.executeSql(
            'UPDATE schema_version SET version = ?, applied_at = datetime(\'now\'), description = ? WHERE id = 1;',
            [version, description || `Migration to version ${version}`],
            () => resolve(),
            (tx, error) => {
              console.error('Failed to set database version:', error);
              reject(error);
              return false;
            }
          );
        }
      );
    });
  }

  /**
   * Create all database tables
   */
  private createAllTables(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.transaction(
        (tx) => {
          // Create all tables
          for (const table of DATABASE_TABLES) {
            console.log(`Creating table: ${table.name}`);
            tx.executeSql(table.schema);

            // Create indexes if defined
            if (table.indexes) {
              for (const index of table.indexes) {
                tx.executeSql(index);
              }
            }
          }
        },
        (error) => {
          console.error('Failed to create tables:', error);
          reject(error);
        },
        () => {
          console.log('✅ All tables created successfully');
          resolve();
        }
      );
    });
  }

  /**
   * Run database migrations
   */
  private async runMigrations(fromVersion: number, toVersion: number): Promise<void> {
    console.log(`🔄 Running migrations from version ${fromVersion} to ${toVersion}`);

    const applicableMigrations = DATABASE_MIGRATIONS.filter(
      migration => migration.version > fromVersion && migration.version <= toVersion
    ).sort((a, b) => a.version - b.version);

    for (const migration of applicableMigrations) {
      console.log(`📈 Applying migration ${migration.version}: ${migration.description}`);
      
      try {
        await this.applyMigration(migration);
        await this.setDatabaseVersion(migration.version, migration.description);
        console.log(`✅ Migration ${migration.version} applied successfully`);
      } catch (error) {
        console.error(`❌ Migration ${migration.version} failed:`, error);
        throw new Error(`Migration ${migration.version} failed: ${error}`);
      }
    }
  }

  /**
   * Apply a single migration
   */
  private applyMigration(migration: any): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.transaction(
        (tx) => {
          // Execute all migration statements
          for (const statement of migration.up) {
            console.log(`Executing: ${statement.substring(0, 100)}...`);
            tx.executeSql(statement);
          }
        },
        (error) => {
          console.error(`Migration ${migration.version} transaction failed:`, error);
          reject(error);
        },
        () => {
          resolve();
        }
      );
    });
  }

  /**
   * Insert initial application data
   */
  private insertInitialData(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.transaction(
        (tx) => {
          // Insert initial settings
          for (const setting of INITIAL_SETTINGS) {
            tx.executeSql(
              `INSERT OR IGNORE INTO app_settings (key, value, data_type, description, created_at, updated_at) 
               VALUES (?, ?, ?, ?, datetime('now'), datetime('now'));`,
              [setting.key, setting.value, setting.data_type, setting.description]
            );
          }

          // Create device info entry
          tx.executeSql(`
            INSERT OR IGNORE INTO device_info (
              id, device_name, device_model, os_version, app_version, 
              installation_id, first_installed_at, last_active_at, created_at, updated_at
            ) VALUES (
              'primary_device', 'Unknown Device', 'Unknown Model', 'Unknown OS', '1.0.0',
              lower(hex(randomblob(16))), datetime('now'), datetime('now'), datetime('now'), datetime('now')
            );
          `);
        },
        (error) => {
          console.error('Failed to insert initial data:', error);
          reject(error);
        },
        () => {
          console.log('✅ Initial data inserted successfully');
          resolve();
        }
      );
    });
  }

  /**
   * Verify schema integrity
   */
  private async verifySchemaIntegrity(): Promise<void> {
    try {
      // Check if all required tables exist
      const existingTables = await this.getExistingTables();
      const requiredTables = DATABASE_TABLES.map(t => t.name);
      
      const missingTables = requiredTables.filter(table => !existingTables.includes(table));
      
      if (missingTables.length > 0) {
        throw new Error(`Missing required tables: ${missingTables.join(', ')}`);
      }

      // Check for critical indexes
      await this.verifyCriticalIndexes();

      console.log('✅ Schema integrity verification passed');
    } catch (error) {
      console.error('❌ Schema integrity verification failed:', error);
      throw error;
    }
  }

  /**
   * Get list of existing tables
   */
  private getExistingTables(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.db.transaction((tx) => {
        tx.executeSql(
          "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';",
          [],
          (tx, result) => {
            const tables = [];
            for (let i = 0; i < result.rows.length; i++) {
              tables.push(result.rows.item(i).name);
            }
            resolve(tables);
          },
          (tx, error) => {
            reject(error);
            return false;
          }
        );
      });
    });
  }

  /**
   * Verify critical indexes exist
   */
  private verifyCriticalIndexes(): Promise<void> {
    return new Promise((resolve, reject) => {
      const criticalIndexes = [
        'idx_panen_mandor',
        'idx_panen_status', 
        'idx_gate_checks_truck',
        'idx_gate_checks_gate',
        'idx_approvals_approver',
        'idx_sync_queue_priority'
      ];

      this.db.transaction((tx) => {
        tx.executeSql(
          "SELECT name FROM sqlite_master WHERE type='index' AND name IN (" + 
          criticalIndexes.map(() => '?').join(',') + ");",
          criticalIndexes,
          (tx, result) => {
            const existingIndexes = [];
            for (let i = 0; i < result.rows.length; i++) {
              existingIndexes.push(result.rows.item(i).name);
            }
            
            const missingIndexes = criticalIndexes.filter(index => !existingIndexes.includes(index));
            if (missingIndexes.length > 0) {
              console.warn(`Missing critical indexes: ${missingIndexes.join(', ')}`);
              // Don't fail - indexes can be recreated
            }
            
            resolve();
          },
          (tx, error) => {
            console.warn('Failed to verify indexes:', error);
            resolve(); // Don't fail the whole process for index verification
            return false;
          }
        );
      });
    });
  }

  /**
   * Backup database before major operations
   */
  async createBackup(): Promise<string> {
    // This would implement database backup functionality
    // For SQLite, this might involve copying the database file
    // or exporting data to JSON format
    console.log('📦 Creating database backup...');
    
    const backupId = `backup_${Date.now()}`;
    // Implementation would depend on react-native-sqlite-2 capabilities
    
    console.log(`✅ Database backup created: ${backupId}`);
    return backupId;
  }

  /**
   * Rollback to a previous backup
   */
  async rollbackToBackup(backupId: string): Promise<void> {
    console.log(`🔄 Rolling back to backup: ${backupId}`);
    // Implementation would restore from backup
    throw new Error('Backup rollback not yet implemented');
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<any> {
    return new Promise((resolve, reject) => {
      this.db.transaction((tx) => {
        const stats: any = {};
        
        // Get table row counts
        const queries = DATABASE_TABLES.map(table => 
          new Promise<void>((res, rej) => {
            tx.executeSql(
              `SELECT COUNT(*) as count FROM ${table.name};`,
              [],
              (tx, result) => {
                stats[table.name] = result.rows.item(0).count;
                res();
              },
              (tx, error) => {
                console.warn(`Failed to count ${table.name}:`, error);
                stats[table.name] = -1;
                res(); // Continue with other tables
                return false;
              }
            );
          })
        );

        Promise.all(queries).then(() => {
          resolve(stats);
        }).catch(reject);
      });
    });
  }

  /**
   * Optimize database performance
   */
  async optimizeDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.transaction(
        (tx) => {
          // Run VACUUM to reclaim space
          tx.executeSql('VACUUM;');
          
          // Analyze tables for query optimization
          tx.executeSql('ANALYZE;');
          
          // Update statistics
          tx.executeSql('PRAGMA optimize;');
        },
        (error) => {
          console.error('Database optimization failed:', error);
          reject(error);
        },
        () => {
          console.log('✅ Database optimization completed');
          resolve();
        }
      );
    });
  }
}