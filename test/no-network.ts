// Готовий запобіжник: unit-тест не має створювати мережеві з'єднання.
import net from 'node:net';import tls from 'node:tls';
const deny=()=>{throw new Error('NETWORK_DISABLED_FOR_UNIT_TESTS');};
jest.spyOn(net.Socket.prototype,'connect').mockImplementation(deny);
jest.spyOn(tls,'connect').mockImplementation(deny);
if(typeof globalThis.fetch==='function')jest.spyOn(globalThis,'fetch').mockImplementation(async()=>deny());
