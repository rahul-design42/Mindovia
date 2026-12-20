import mongoose from 'mongoose';
import { database } from './env';

/** Connects. Indexes are made by `prepareDatabase`, where a failure is seen. */
export const connectDB = async () => {
  const { uri, name } = database();
  await mongoose.connect(uri, { autoIndex: false, ...(name ? { dbName: name } : {}) });
  console.log(`Database: ${mongoose.connection.name}`);
};

/**
 * Makes every index the models ask for. Those already there are left alone. One that cannot be made (for example a
 * unique rule the old data breaks) does not stop the others or the server; it is reported.
 */
export const prepareDatabase = async () => {
  const failed: { model: string; message: string }[] = [];
  for (const model of Object.values(mongoose.models)) {
    await model.createCollection().catch(() => {}); // already there
    for (const [fields, options] of model.schema.indexes()) {
      try {
        await model.collection.createIndex(fields as any, { ...(options as any) });
      } catch (e: any) {
        failed.push({ model: model.modelName, message: `Index on ${model.modelName} ${JSON.stringify(fields)}: ${e.message}` });
      }
    }
  }
  return failed;
};
