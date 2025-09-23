import { fetchAuthSession } from 'aws-amplify/auth';
import {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  DeleteItemCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';

export interface Configuration {
  userId: string;
  configId: string;
  configType: string;
  name: string;
  data: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export type CreateConfigurationInput = Omit<Configuration, 'userId' | 'createdAt' | 'updatedAt'>;
export type UpdateConfigurationInput = Partial<
  Omit<Configuration, 'userId' | 'configId' | 'createdAt'>
> & {
  configId: string;
};

class ConfigurationService {
  private client: DynamoDBClient;
  private tableName: string;

  constructor() {
    this.client = new DynamoDBClient({
      region: import.meta.env.VITE_AWS_REGION || 'us-east-1',
      credentials: async () => {
        const session = await fetchAuthSession();
        return session.credentials!;
      },
    });
    this.tableName = import.meta.env.VITE_CONFIGURATIONS_TABLE || 'showrunner-dev-configurations';
  }

  async getUserConfigurations(userId: string, configType?: string): Promise<Configuration[]> {
    try {
      const params = {
        TableName: this.tableName,
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: marshall({
          ':userId': userId,
          ...(configType && { ':configType': configType }),
        }),
        ...(configType && {
          IndexName: 'ConfigTypeIndex',
          KeyConditionExpression: 'userId = :userId AND configType = :configType',
        }),
      };

      const command = new QueryCommand(params);
      const result = await this.client.send(command);

      return (result.Items || []).map((item) => unmarshall(item) as Configuration);
    } catch (error) {
      console.error('Error fetching user configurations:', error);
      throw error;
    }
  }

  async getConfiguration(userId: string, configId: string): Promise<Configuration | null> {
    try {
      const params = {
        TableName: this.tableName,
        Key: marshall({ userId, configId }),
      };

      const command = new GetItemCommand(params);
      const result = await this.client.send(command);

      return result.Item ? (unmarshall(result.Item) as Configuration) : null;
    } catch (error) {
      console.error('Error fetching configuration:', error);
      throw error;
    }
  }

  async createConfiguration(
    userId: string,
    config: CreateConfigurationInput,
  ): Promise<Configuration> {
    try {
      const now = new Date().toISOString();
      const configToSave: Configuration = {
        userId,
        ...config,
        createdAt: now,
        updatedAt: now,
      };

      const params = {
        TableName: this.tableName,
        Item: marshall(configToSave),
        ConditionExpression: 'attribute_not_exists(userId) AND attribute_not_exists(configId)',
      };

      const command = new PutItemCommand(params);
      await this.client.send(command);

      return configToSave;
    } catch (error) {
      console.error('Error creating configuration:', error);
      throw error;
    }
  }

  async updateConfiguration(
    userId: string,
    updates: UpdateConfigurationInput,
  ): Promise<Configuration> {
    try {
      const now = new Date().toISOString();
      const { configId, ...updateData } = updates;

      // Build update expression
      const updateExpressions: string[] = [];
      const expressionAttributeNames: Record<string, string> = {};
      const expressionAttributeValues: Record<string, any> = { ':updatedAt': now };

      Object.entries(updateData).forEach(([key, value]) => {
        if (value !== undefined) {
          const attrName = `#${key}`;
          const attrValue = `:${key}`;
          updateExpressions.push(`${attrName} = ${attrValue}`);
          expressionAttributeNames[attrName] = key;
          expressionAttributeValues[attrValue] = value;
        }
      });

      updateExpressions.push('#updatedAt = :updatedAt');
      expressionAttributeNames['#updatedAt'] = 'updatedAt';

      const params = {
        TableName: this.tableName,
        Key: marshall({ userId, configId }),
        UpdateExpression: `SET ${updateExpressions.join(', ')}`,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: marshall(expressionAttributeValues),
        ReturnValues: 'ALL_NEW' as const,
        ConditionExpression: 'attribute_exists(userId) AND attribute_exists(configId)',
      };

      const command = new UpdateItemCommand(params);
      const result = await this.client.send(command);

      if (!result.Attributes) {
        throw new Error('Update failed - no attributes returned');
      }

      return unmarshall(result.Attributes) as Configuration;
    } catch (error) {
      console.error('Error updating configuration:', error);
      throw error;
    }
  }

  async deleteConfiguration(userId: string, configId: string): Promise<void> {
    try {
      const params = {
        TableName: this.tableName,
        Key: marshall({ userId, configId }),
        ConditionExpression: 'attribute_exists(userId) AND attribute_exists(configId)',
      };

      const command = new DeleteItemCommand(params);
      await this.client.send(command);
    } catch (error) {
      console.error('Error deleting configuration:', error);
      throw error;
    }
  }

  async getConfigurationsByType(userId: string, configType: string): Promise<Configuration[]> {
    return this.getUserConfigurations(userId, configType);
  }
}

export const configurationService = new ConfigurationService();
