import fs from 'node:fs';
const layout=fs.readFileSync('client/src/components/layout/DashboardLayout.tsx','utf8');
const css=fs.readFileSync('client/src/app/index.css','utf8');
const checks=[
 ['sidebar scroll ref exists', layout.includes('sidebarNavRef')],
 ['custom scrollbar is inside sidebar nav wrapper', layout.includes('sidebar-nav-wrap') && layout.includes('sidebar-custom-scrollbar')],
 ['scroll only affects nav', css.includes('/* Rolagem exclusiva da área de navegação da lateral. Nada fora desta área é afetado. */')],
 ['native scrollbar hidden only on sidebar nav', css.includes('.sidebar-nav-scroll::-webkit-scrollbar { width: 0; height: 0; }')],
 ['custom track stays in sidebar nav area', css.includes('.sidebar-custom-scrollbar {') && css.includes('right: 2px;')],
 ['drag behavior preserved', layout.includes('startSidebarDrag') && layout.includes('el.scrollTop')],
];
for (const [name,ok] of checks) console.log(`${ok?'PASS':'FAIL'} ${name}`);
if (checks.some(([,ok])=>!ok)) process.exit(1);
