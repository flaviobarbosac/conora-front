/**
 * Wires mobile/ios/ShareExtension into App.xcodeproj and App Group on the host app.
 * Idempotent — safe to run on every cap:sync:ios / CI.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pbxPath = join(root, 'mobile/ios/App/App.xcodeproj/project.pbxproj')
const entitlementsPath = join(root, 'mobile/ios/App/App/App.entitlements')
const shareDir = join(root, 'mobile/ios/ShareExtension')

if (!existsSync(pbxPath) || !existsSync(join(shareDir, 'ShareViewController.swift'))) {
  console.warn('[ensure-ios-share-extension] Projeto iOS ou ShareExtension ausente.')
  process.exit(0)
}

const MARK = 'A2SHARE0000000000000020 /* ShareExtension */'
let pbx = readFileSync(pbxPath, 'utf8')

/** Repair wiring if target exists but is not embedded / listed. */
function wireShareIntoApp(text) {
  if (!text.includes(MARK)) return text
  if (!text.includes('A2SHARE0000000000000020 /* ShareExtension */,\n\t\t\t);') &&
      text.includes('targets = (\n\t\t\t\t504EC3031FED79650016851F /* App */,\n\t\t\t);')) {
    text = text.replace(
      'targets = (\n\t\t\t\t504EC3031FED79650016851F /* App */,\n\t\t\t);',
      'targets = (\n\t\t\t\t504EC3031FED79650016851F /* App */,\n\t\t\t\tA2SHARE0000000000000020 /* ShareExtension */,\n\t\t\t);',
    )
  }
  if (!text.includes('A2SHARE0000000000000033 /* Embed Foundation Extensions */,')) {
    text = text.replace(
      `buildPhases = (
\t\t\t\t504EC3001FED79650016851F /* Sources */,
\t\t\t\t504EC3011FED79650016851F /* Frameworks */,
\t\t\t\t504EC3021FED79650016851F /* Resources */,
\t\t\t);
\t\t\tbuildRules = (
\t\t\t);
\t\t\tdependencies = (
\t\t\t);
\t\t\tname = App;`,
      `buildPhases = (
\t\t\t\t504EC3001FED79650016851F /* Sources */,
\t\t\t\t504EC3011FED79650016851F /* Frameworks */,
\t\t\t\t504EC3021FED79650016851F /* Resources */,
\t\t\t\tA2SHARE0000000000000033 /* Embed Foundation Extensions */,
\t\t\t);
\t\t\tbuildRules = (
\t\t\t);
\t\t\tdependencies = (
\t\t\t\tA2SHARE0000000000000040 /* PBXTargetDependency */,
\t\t\t);
\t\t\tname = App;`,
    )
  }
  if (!text.includes('A2SHARE0000000000000001 /* ShareExtension.appex */,')) {
    text = text.replace(
      '504EC3041FED79650016851F /* App.app */,\n\t\t\t);',
      '504EC3041FED79650016851F /* App.app */,\n\t\t\t\tA2SHARE0000000000000001 /* ShareExtension.appex */,\n\t\t\t);',
    )
  }
  if (!text.includes('A2SHARE0000000000000060 /* ShareExtension */,')) {
    text = text.replace(
      '504EC3061FED79650016851F /* App */,\n\t\t\t\t504EC3051FED79650016851F /* Products */,',
      '504EC3061FED79650016851F /* App */,\n\t\t\t\tA2SHARE0000000000000060 /* ShareExtension */,\n\t\t\t\t504EC3051FED79650016851F /* Products */,',
    )
  }
  return text
}

pbx = wireShareIntoApp(pbx)
if (pbx !== readFileSync(pbxPath, 'utf8') && pbx.includes(MARK)) {
  writeFileSync(pbxPath, pbx)
  console.log('[ensure-ios-share-extension] ShareExtension religada ao App (targets/embed)')
}

if (!pbx.includes(MARK)) {
  const ids = {
    product: 'A2SHARE0000000000000001',
    fileSwift: 'A2SHARE0000000000000002',
    filePlist: 'A2SHARE0000000000000003',
    fileEnt: 'A2SHARE0000000000000004',
    buildSwift: 'A2SHARE0000000000000010',
    buildEmbed: 'A2SHARE0000000000000011',
    target: 'A2SHARE0000000000000020',
    sources: 'A2SHARE0000000000000030',
    resources: 'A2SHARE0000000000000031',
    frameworks: 'A2SHARE0000000000000032',
    embed: 'A2SHARE0000000000000033',
    dep: 'A2SHARE0000000000000040',
    proxy: 'A2SHARE0000000000000041',
    cfgList: 'A2SHARE0000000000000050',
    cfgDebug: 'A2SHARE0000000000000051',
    cfgRelease: 'A2SHARE0000000000000052',
    group: 'A2SHARE0000000000000060',
  }

  pbx = pbx.replace(
    '/* End PBXBuildFile section */',
    `\t\t${ids.buildSwift} /* ShareViewController.swift in Sources */ = {isa = PBXBuildFile; fileRef = ${ids.fileSwift} /* ShareViewController.swift */; };
\t\t${ids.buildEmbed} /* ShareExtension.appex in Embed Foundation Extensions */ = {isa = PBXBuildFile; fileRef = ${ids.product} /* ShareExtension.appex */; settings = {ATTRIBUTES = (RemoveHeadersOnCopy, ); }; };
/* End PBXBuildFile section */`,
  )

  pbx = pbx.replace(
    '/* End PBXFileReference section */',
    `\t\t${ids.product} /* ShareExtension.appex */ = {isa = PBXFileReference; explicitFileType = "wrapper.app-extension"; includeInIndex = 0; path = ShareExtension.appex; sourceTree = BUILT_PRODUCTS_DIR; };
\t\t${ids.fileSwift} /* ShareViewController.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ShareViewController.swift; sourceTree = "<group>"; };
\t\t${ids.filePlist} /* Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
\t\t${ids.fileEnt} /* ShareExtension.entitlements */ = {isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = ShareExtension.entitlements; sourceTree = "<group>"; };
/* End PBXFileReference section */`,
  )

  pbx = pbx.replace(
    '/* End PBXFrameworksBuildPhase section */',
    `\t\t${ids.frameworks} /* Frameworks */ = {
\t\t\tisa = PBXFrameworksBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tfiles = (
\t\t\t);
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t};
/* End PBXFrameworksBuildPhase section */`,
  )

  pbx = pbx.replace(
    '504EC3051FED79650016851F /* Products */ = {\n\t\t\tisa = PBXGroup;\n\t\t\tchildren = (\n\t\t\t\t504EC3041FED79650016851F /* App.app */,\n\t\t\t);',
    `504EC3051FED79650016851F /* Products */ = {
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
\t\t\t\t504EC3041FED79650016851F /* App.app */,
\t\t\t\t${ids.product} /* ShareExtension.appex */,
\t\t\t);`,
  )

  pbx = pbx.replace(
    '504EC2FB1FED79650016851F = {\n\t\t\tisa = PBXGroup;\n\t\t\tchildren = (\n\t\t\t\t958DCC722DB07C7200EA8C5F /* debug.xcconfig */,\n\t\t\t\t504EC3061FED79650016851F /* App */,\n\t\t\t\t504EC3051FED79650016851F /* Products */,\n\t\t\t);',
    `504EC2FB1FED79650016851F = {
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
\t\t\t\t958DCC722DB07C7200EA8C5F /* debug.xcconfig */,
\t\t\t\t504EC3061FED79650016851F /* App */,
\t\t\t\t${ids.group} /* ShareExtension */,
\t\t\t\t504EC3051FED79650016851F /* Products */,
\t\t\t);`,
  )

  pbx = pbx.replace(
    '/* End PBXGroup section */',
    `\t\t${ids.group} /* ShareExtension */ = {
\t\t\tisa = PBXGroup;
\t\t\tchildren = (
\t\t\t\t${ids.fileSwift} /* ShareViewController.swift */,
\t\t\t\t${ids.filePlist} /* Info.plist */,
\t\t\t\t${ids.fileEnt} /* ShareExtension.entitlements */,
\t\t\t);
\t\t\tname = ShareExtension;
\t\t\tpath = ../ShareExtension;
\t\t\tsourceTree = "<group>";
\t\t};
/* End PBXGroup section */`,
  )

  pbx = pbx.replace(
    '/* End PBXNativeTarget section */',
    `\t\t${ids.target} /* ShareExtension */ = {
\t\t\tisa = PBXNativeTarget;
\t\t\tbuildConfigurationList = ${ids.cfgList} /* Build configuration list for PBXNativeTarget "ShareExtension" */;
\t\t\tbuildPhases = (
\t\t\t\t${ids.sources} /* Sources */,
\t\t\t\t${ids.frameworks} /* Frameworks */,
\t\t\t\t${ids.resources} /* Resources */,
\t\t\t);
\t\t\tbuildRules = (
\t\t\t);
\t\t\tdependencies = (
\t\t\t);
\t\t\tname = ShareExtension;
\t\t\tproductName = ShareExtension;
\t\t\tproductReference = ${ids.product} /* ShareExtension.appex */;
\t\t\tproductType = "com.apple.product-type.app-extension";
\t\t};
/* End PBXNativeTarget section */`,
  )

  // Embed + dependency on App target
  pbx = pbx.replace(
    `504EC3031FED79650016851F /* App */ = {
\t\t\tisa = PBXNativeTarget;
\t\t\tbuildConfigurationList = 504EC3161FED79650016851F /* Build configuration list for PBXNativeTarget "App" */;
\t\t\tbuildPhases = (
\t\t\t\t504EC3001FED79650016851F /* Sources */,
\t\t\t\t504EC3011FED79650016851F /* Frameworks */,
\t\t\t\t504EC3021FED79650016851F /* Resources */,
\t\t\t);
\t\t\tbuildRules = (
\t\t\t);
\t\t\tdependencies = (
\t\t\t);`,
    `504EC3031FED79650016851F /* App */ = {
\t\t\tisa = PBXNativeTarget;
\t\t\tbuildConfigurationList = 504EC3161FED79650016851F /* Build configuration list for PBXNativeTarget "App" */;
\t\t\tbuildPhases = (
\t\t\t\t504EC3001FED79650016851F /* Sources */,
\t\t\t\t504EC3011FED79650016851F /* Frameworks */,
\t\t\t\t504EC3021FED79650016851F /* Resources */,
\t\t\t\t${ids.embed} /* Embed Foundation Extensions */,
\t\t\t);
\t\t\tbuildRules = (
\t\t\t);
\t\t\tdependencies = (
\t\t\t\t${ids.dep} /* PBXTargetDependency */,
\t\t\t);`,
  )

  pbx = pbx.replace(
    `targets = (
\t\t\t\t504EC3031FED79650016851F /* App */,
\t\t\t);`,
    `targets = (
\t\t\t\t504EC3031FED79650016851F /* App */,
\t\t\t\t${ids.target} /* ShareExtension */,
\t\t\t);`,
  )

  pbx = pbx.replace(
    'TargetAttributes = {\n\t\t\t\t\t504EC3031FED79650016851F = {',
    `TargetAttributes = {
\t\t\t\t\t${ids.target} = {
\t\t\t\t\t\tCreatedOnToolsVersion = 15.0;
\t\t\t\t\t\tDevelopmentTeam = N2JF8644LJ;
\t\t\t\t\t\tProvisioningStyle = Automatic;
\t\t\t\t\t};
\t\t\t\t\t504EC3031FED79650016851F = {`,
  )

  pbx = pbx.replace(
    '/* End PBXResourcesBuildPhase section */',
    `\t\t${ids.resources} /* Resources */ = {
\t\t\tisa = PBXResourcesBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tfiles = (
\t\t\t);
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t};
/* End PBXResourcesBuildPhase section */`,
  )

  pbx = pbx.replace(
    '/* End PBXSourcesBuildPhase section */',
    `\t\t${ids.sources} /* Sources */ = {
\t\t\tisa = PBXSourcesBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tfiles = (
\t\t\t\t${ids.buildSwift} /* ShareViewController.swift in Sources */,
\t\t\t);
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t};
/* End PBXSourcesBuildPhase section */`,
  )

  // Copy Files (Embed Foundation Extensions) + dependency objects
  if (!pbx.includes('/* Begin PBXCopyFilesBuildPhase section */')) {
    pbx = pbx.replace(
      '/* Begin PBXResourcesBuildPhase section */',
      `/* Begin PBXCopyFilesBuildPhase section */
\t\t${ids.embed} /* Embed Foundation Extensions */ = {
\t\t\tisa = PBXCopyFilesBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tdstPath = "";
\t\t\tdstSubfolderSpec = 13;
\t\t\tfiles = (
\t\t\t\t${ids.buildEmbed} /* ShareExtension.appex in Embed Foundation Extensions */,
\t\t\t);
\t\t\tname = "Embed Foundation Extensions";
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t};
/* End PBXCopyFilesBuildPhase section */

/* Begin PBXResourcesBuildPhase section */`,
    )
  }

  if (!pbx.includes('/* Begin PBXTargetDependency section */')) {
    pbx = pbx.replace(
      '/* Begin PBXVariantGroup section */',
      `/* Begin PBXContainerItemProxy section */
\t\t${ids.proxy} /* PBXContainerItemProxy */ = {
\t\t\tisa = PBXContainerItemProxy;
\t\t\tcontainerPortal = 504EC2FC1FED79650016851F /* Project object */;
\t\t\tproxyType = 1;
\t\t\tremoteGlobalIDString = ${ids.target};
\t\t\tremoteInfo = ShareExtension;
\t\t};
/* End PBXContainerItemProxy section */

/* Begin PBXTargetDependency section */
\t\t${ids.dep} /* PBXTargetDependency */ = {
\t\t\tisa = PBXTargetDependency;
\t\t\ttarget = ${ids.target} /* ShareExtension */;
\t\t\ttargetProxy = ${ids.proxy} /* PBXContainerItemProxy */;
\t\t};
/* End PBXTargetDependency section */

/* Begin PBXVariantGroup section */`,
    )
  }

  pbx = pbx.replace(
    '/* End XCBuildConfiguration section */',
    `\t\t${ids.cfgDebug} /* Debug */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbuildSettings = {
\t\t\t\tCODE_SIGN_ENTITLEMENTS = ../ShareExtension/ShareExtension.entitlements;
\t\t\t\tCODE_SIGN_STYLE = Automatic;
\t\t\t\tCURRENT_PROJECT_VERSION = 2601048;
\t\t\t\tDEVELOPMENT_TEAM = N2JF8644LJ;
\t\t\t\tGENERATE_INFOPLIST_FILE = NO;
\t\t\t\tINFOPLIST_FILE = ../ShareExtension/Info.plist;
\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = 15.0;
\t\t\t\tLD_RUNPATH_SEARCH_PATHS = (
\t\t\t\t\t"$(inherited)",
\t\t\t\t\t"@executable_path/Frameworks",
\t\t\t\t\t"@executable_path/../../Frameworks",
\t\t\t\t);
\t\t\t\tMARKETING_VERSION = 26.1.48;
\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = br.com.conora.app.share;
\t\t\t\tPRODUCT_NAME = "$(TARGET_NAME)";
\t\t\t\tSKIP_INSTALL = YES;
\t\t\t\tSWIFT_VERSION = 5.0;
\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";
\t\t\t};
\t\t\tname = Debug;
\t\t};
\t\t${ids.cfgRelease} /* Release */ = {
\t\t\tisa = XCBuildConfiguration;
\t\t\tbuildSettings = {
\t\t\t\tCODE_SIGN_ENTITLEMENTS = ../ShareExtension/ShareExtension.entitlements;
\t\t\t\tCODE_SIGN_STYLE = Automatic;
\t\t\t\tCURRENT_PROJECT_VERSION = 2601048;
\t\t\t\tDEVELOPMENT_TEAM = N2JF8644LJ;
\t\t\t\tGENERATE_INFOPLIST_FILE = NO;
\t\t\t\tINFOPLIST_FILE = ../ShareExtension/Info.plist;
\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = 15.0;
\t\t\t\tLD_RUNPATH_SEARCH_PATHS = (
\t\t\t\t\t"$(inherited)",
\t\t\t\t\t"@executable_path/Frameworks",
\t\t\t\t\t"@executable_path/../../Frameworks",
\t\t\t\t);
\t\t\t\tMARKETING_VERSION = 26.1.48;
\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = br.com.conora.app.share;
\t\t\t\tPRODUCT_NAME = "$(TARGET_NAME)";
\t\t\t\tSKIP_INSTALL = YES;
\t\t\t\tSWIFT_VERSION = 5.0;
\t\t\t\tTARGETED_DEVICE_FAMILY = "1,2";
\t\t\t};
\t\t\tname = Release;
\t\t};
/* End XCBuildConfiguration section */`,
  )

  pbx = pbx.replace(
    '/* End XCConfigurationList section */',
    `\t\t${ids.cfgList} /* Build configuration list for PBXNativeTarget "ShareExtension" */ = {
\t\t\tisa = XCConfigurationList;
\t\t\tbuildConfigurations = (
\t\t\t\t${ids.cfgDebug} /* Debug */,
\t\t\t\t${ids.cfgRelease} /* Release */,
\t\t\t);
\t\t\tdefaultConfigurationIsVisible = 0;
\t\t\tdefaultConfigurationName = Release;
\t\t};
/* End XCConfigurationList section */`,
  )

  writeFileSync(pbxPath, pbx)
  console.log('[ensure-ios-share-extension] ShareExtension ligado ao App.xcodeproj')
} else {
  console.log('[ensure-ios-share-extension] ShareExtension ja estava no projeto')
}

if (existsSync(entitlementsPath)) {
  let ent = readFileSync(entitlementsPath, 'utf8')
  if (!ent.includes('group.br.com.conora.app')) {
    if (ent.includes('<key>com.apple.security.application-groups</key>')) {
      console.log('[ensure-ios-share-extension] App Group key presente sem o group id — verifique App.entitlements')
    } else {
      ent = ent.replace(
        '</dict>\n</plist>',
        `\t<key>com.apple.security.application-groups</key>
\t<array>
\t\t<string>group.br.com.conora.app</string>
\t</array>
</dict>
</plist>`,
      )
      writeFileSync(entitlementsPath, ent)
      console.log('[ensure-ios-share-extension] App Group adicionado em App.entitlements')
    }
  }
}
