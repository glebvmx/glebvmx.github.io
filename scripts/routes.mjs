// Pages has no server-side redirect rules. Each entry in moves becomes a small
// compatibility page after the Hugo build: the target canonical, a zero-delay
// meta refresh and a passthrough of the URL fragment.
export const moves=new Map([
  ['articles/virtual-infrastructure-control-plane/index.html','/projects/clavirt/'],
  ['ru/articles/virtual-infrastructure-control-plane/index.html','/ru/projects/clavirt/'],
  ['articles/recoverable-vm-operations/index.html','/projects/clavirt/'],
  ['ru/articles/recoverable-vm-operations/index.html','/ru/projects/clavirt/'],
  ['articles/linux-network-os-go-userland/index.html','/projects/hop-nos/'],
  ['ru/articles/linux-network-os-go-userland/index.html','/ru/projects/hop-nos/'],
  ['articles/network-appliance-kernel-upgrades/index.html','/projects/hop-nos/'],
  ['ru/articles/network-appliance-kernel-upgrades/index.html','/ru/projects/hop-nos/'],
  ['articles/linux-network-os-go-buildroot/index.html','/projects/hop-nos/'],
  ['ru/articles/linux-network-os-go-buildroot/index.html','/ru/projects/hop-nos/'],
])

// Files removed on purpose. They must stay absent from the build and answer 404.
export const gone=[
  'evidence/clavirt-domain.png',
  'evidence/clavirt-inventory.png',
  'evidence/clavirt-reconcile.png',
  'evidence/clavirt-repeat.png',
  'evidence/hop-completion.png',
  'evidence/hop-confirmed.png',
  'evidence/hop-console.png',
  'evidence/hop-fallback.png',
  'evidence/hop-services.png',
  'evidence/hop-trial.png',
  'og/articles-linux-network-os-go-userland-.png',
  'og/articles-network-appliance-kernel-upgrades-.png',
  'og/articles-recoverable-vm-operations-.png',
  'og/articles-virtual-infrastructure-control-plane-.png',
  'og/ru-articles-linux-network-os-go-userland-.png',
  'og/ru-articles-network-appliance-kernel-upgrades-.png',
  'og/ru-articles-recoverable-vm-operations-.png',
  'og/ru-articles-virtual-infrastructure-control-plane-.png',
]
