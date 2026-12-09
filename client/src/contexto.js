// Estado global leve: dados da empresa, certificado e listas usadas em vários formulários.
import { createContext, useContext } from 'react';

export const CtxApp = createContext({});
export const useApp = () => useContext(CtxApp);
