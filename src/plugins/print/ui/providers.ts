import { addActionBarItem } from '@vendure/admin-ui/core';

export default [
  addActionBarItem({
    id: 'print-invoice',
    locationId: 'order-detail',
    label: 'Print invoice',
    icon: 'printer',
    // routerLink yerine onClick:
    onClick: () => {
      // Tarayıcı yazdırma diyaloğunu açar
      window.print();
    },
    requiresPermission: 'ReadOrder',
  }),
];

