import { createKem } from './kem.js';

export const mlKem512 = createKem({ name: 'ML-KEM-512', k: 2, eta1: 3, du: 10, dv: 4 });
export const mlKem768 = createKem({ name: 'ML-KEM-768', k: 3, eta1: 2, du: 10, dv: 4 });
export const mlKem1024 = createKem({ name: 'ML-KEM-1024', k: 4, eta1: 2, du: 11, dv: 5 });
