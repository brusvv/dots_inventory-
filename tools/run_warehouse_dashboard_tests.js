#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const files = [
  path.join(root, 'src/apps_script/core/dates/00_DI3_DateCore.gs'),
  path.join(root, 'src/apps_script/00_DI3_OperationState.gs'),
  path.join(root, 'src/apps_script/core/money/30_DI3_MoneyMathCore.gs'),
  path.join(root, 'src/apps_script/30_DI3_MoneyCore.gs'),
  path.join(root, 'src/apps_script/30_DI3_MoneyMigration.gs'),
  path.join(root, 'src/apps_script/00_DI3_AppConfig.gs'),
  path.join(root, 'src/apps_script/29_DI3_SettingsRepository.gs'),
  path.join(root, 'src/apps_script/07_DI3_StockCore.gs'),
  path.join(root, 'src/apps_script/infrastructure/triggers/DI3_TriggerLifecycle.gs'),
  path.join(root, 'src/apps_script/19_DI3_WarehouseViews.gs'),
  path.join(root, 'tests/apps_script/38_DI3_WarehouseDashboardTests.gs')
];
for (const file of files) {
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: path.relative(root, file) });
}
const result = di3RunWarehouseDashboardUnitTests();
process.stdout.write(JSON.stringify(result, null, 2) + '\n');
if (result.status !== 'PASS' || result.failed !== 0) process.exitCode = 1;
