
export interface ZabbixConfig {
  url: string;
  token: string;
}

export class ZabbixApiService {
  private async call(config: ZabbixConfig, method: string, params: any) {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json-rpc',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method,
        params,
        auth: config.token,
        id: 1,
      }),
    });
    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.data || data.error.message);
    }
    return data.result;
  }

  async getTemplates(config: ZabbixConfig) {
    return this.call(config, 'template.get', {
      output: ['templateid', 'name'],
      sortfield: 'name',
    });
  }

  async getTriggers(config: ZabbixConfig, templateId: string) {
    return this.call(config, 'trigger.get', {
      output: ['triggerid', 'description', 'expression', 'recovery_expression', 'priority', 'comments'],
      templateids: templateId,
      sortfield: 'description',
    });
  }

  async updateTrigger(config: ZabbixConfig, triggerId: string, data: { expression?: string; recovery_expression?: string; priority?: number }) {
    return this.call(config, 'trigger.update', {
      triggerid: triggerId,
      ...data,
    });
  }
}

export const zabbixApi = new ZabbixApiService();
