import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AdminArizalar from './AdminArizalar';
import { supabase } from '../services/supabase';
import { useApp } from '../context/AppContext';
jest.mock('../services/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
jest.mock('../context/AppContext', () => ({ useApp: jest.fn() }));
let root, host, kinds;
beforeEach(() => {
 global.IS_REACT_ACT_ENVIRONMENT = true;
 host = document.createElement('div'); document.body.append(host); root = createRoot(host); kinds = [];
 useApp.mockReturnValue({ cloud: true, user: { id: 'admin-1', role: 'admin', active: true, adminPages: [] } });
 supabase.rpc.mockResolvedValue({ data: true });
 supabase.from.mockImplementation(() => {
  let kind;
  const q = {select: () => q, eq: (key, value) => { if (key === 'kind') { kind = value; kinds.push(value); } return q; }, order: () => q,
   range: async () => ({ data: [{id: kind, name: kind, phone: '+998901234567', course: 'AI profit', status: 'new', created_at: '2026-11-09T08:00:00Z'}], count: 1 })};
  return q;
 });
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); jest.clearAllMocks(); });
test('all active admins see three separately queried sections without page assignment', async () => {
 await act(async () => root.render(<AdminArizalar />));
 expect(kinds.sort()).toEqual(['consultation', 'online', 'registration']);
 expect(host.querySelectorAll('tbody tr').length).toBe(3);
});
test('server denial never queries leads', async () => {
 supabase.rpc.mockResolvedValue({data:false});
 await act(async () => root.render(<AdminArizalar />));
 expect(supabase.from).not.toHaveBeenCalled();
 expect(host.textContent).toContain('Faol admin hisobi');
});
test('student cannot request leads', async () => {
 useApp.mockReturnValue({cloud:true,user:{id:'s',role:'student',active:true}});
 await act(async () => root.render(<AdminArizalar />));
 expect(supabase.rpc).not.toHaveBeenCalled();
 expect(supabase.from).not.toHaveBeenCalled();
});
test('demo mode does not show fabricated leads', async () => {
 useApp.mockReturnValue({cloud:false,user:{id:'a',role:'admin',active:true}});
 await act(async () => root.render(<AdminArizalar />));
 expect(supabase.from).not.toHaveBeenCalled();
 expect(host.textContent).toContain('Demo ma’lumotlar ko‘rsatilmaydi');
});
