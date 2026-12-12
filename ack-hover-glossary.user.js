// ==UserScript==
// @name         ACK Hover Glossary
// @namespace    https://github.com/sapphirew/ack-hover-glossary
// @version      1.2.0
// @description  Hover over names in aws-controllers-k8s code on GitHub (svcapitypes, ko, rm, f0f1elem, Spec fields, hooks, generator.yaml keys…) to see a plain-English explanation.
// @match        https://github.com/*
// @homepageURL  https://github.com/sapphirew/ack-hover-glossary
// @supportURL   https://github.com/sapphirew/ack-hover-glossary/issues
// @updateURL    https://raw.githubusercontent.com/sapphirew/ack-hover-glossary/main/ack-hover-glossary.user.js
// @downloadURL  https://raw.githubusercontent.com/sapphirew/ack-hover-glossary/main/ack-hover-glossary.user.js
// @license      Apache-2.0
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_addStyle
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Settings
   * ------------------------------------------------------------------ */
  const gmGet = (k, d) => (typeof GM_getValue === 'function' ? GM_getValue(k, d) : d);
  const gmSet = (k, v) => (typeof GM_setValue === 'function' ? GM_setValue(k, v) : undefined);
  const settings = {
    underlineAll: gmGet('underlineAll', true),   // dotted underline on every known name
    extraRepos: gmGet('extraRepos', []),         // "owner/repo" entries enabled by hand
    disabledRepos: gmGet('disabledRepos', []),   // "owner/repo" entries disabled by hand
  };

  /* ------------------------------------------------------------------ *
   *  Where to run
   * ------------------------------------------------------------------ */
  const ACK_REPO_NAME = /^(?:[a-z0-9]+-controller|runtime|code-generator|test-infra|community|pkg|ack-chart)$/;
  function repoInfo() {
    const [, owner, repo] = location.pathname.split('/');
    if (!owner || !repo) return null;
    const full = `${owner}/${repo}`;
    const svc = (repo.match(/^([a-z0-9]+)-controller$/) || [])[1] || null;
    return { owner, repo, full, svc };
  }
  function isEnabledHere() {
    const r = repoInfo();
    if (!r) return false;
    if (settings.disabledRepos.includes(r.full)) return false;
    if (settings.extraRepos.includes(r.full)) return true;
    return r.owner === 'aws-controllers-k8s' || ACK_REPO_NAME.test(r.repo);
  }
  const filePath = () => location.pathname;

  /* ------------------------------------------------------------------ *
   *  Dictionary
   *  cat: gen = generated controller code, rt = ACK runtime,
   *       sdk = AWS SDK, k8s = Kubernetes, cfg = generator.yaml / hooks
   * ------------------------------------------------------------------ */
  const CATS = {
    gen: { label: 'Generated controller code', color: '#d1572b' },
    rt:  { label: 'ACK runtime (shared by all controllers)', color: '#b8860b' },
    sdk: { label: 'AWS SDK for Go v2', color: '#4a63d8' },
    k8s: { label: 'Kubernetes', color: '#1f9a8a' },
    cfg: { label: 'generator.yaml / custom code', color: '#9b4fb5' },
  };
  const PKG = {
    ackv1alpha1: 'github.com/aws-controllers-k8s/runtime/apis/core/v1alpha1',
    acktypes: 'github.com/aws-controllers-k8s/runtime/pkg/types',
    ackcompare: 'github.com/aws-controllers-k8s/runtime/pkg/compare',
    ackerr: 'github.com/aws-controllers-k8s/runtime/pkg/errors',
    ackerrors: 'github.com/aws-controllers-k8s/runtime/pkg/errors',
    acktags: 'github.com/aws-controllers-k8s/runtime/pkg/tags',
    ackrtlog: 'github.com/aws-controllers-k8s/runtime/pkg/runtime/log',
    ackrequeue: 'github.com/aws-controllers-k8s/runtime/pkg/requeue',
    ackmetrics: 'github.com/aws-controllers-k8s/runtime/pkg/metrics',
    ackcondition: 'github.com/aws-controllers-k8s/runtime/pkg/condition',
    ackcfg: 'github.com/aws-controllers-k8s/runtime/pkg/config',
    ackrt: 'github.com/aws-controllers-k8s/runtime/pkg/runtime',
    ackutil: 'github.com/aws-controllers-k8s/runtime/pkg/util',
    metav1: 'k8s.io/apimachinery/pkg/apis/meta/v1',
    corev1: 'k8s.io/api/core/v1',
    rtclient: 'sigs.k8s.io/controller-runtime/pkg/client',
    ctrlrt: 'sigs.k8s.io/controller-runtime',
    k8sctrlutil: 'sigs.k8s.io/controller-runtime/pkg/controller/controllerutil',
    smithy: 'github.com/aws/smithy-go',
    aws: 'github.com/aws/aws-sdk-go-v2/aws',
  };

  // [category, plain-English explanation, options]
  // options.noScan: don't underline it everywhere (too common), only explain on hover
  // options.when(ctx): only explain when this returns true
  const D = {
    /* ---- package nicknames (import aliases) ---- */
    svcapitypes: ['gen', 'Package nickname for <b>this controller’s own resource types</b> (<code>apis/v1alpha1</code>). These are the Go structs that hold the user’s YAML. Read it as “service API types”.'],
    svcsdk: ['sdk', 'Package nickname for the <b>AWS SDK client</b> for this service (<code>aws-sdk-go-v2/service/&lt;svc&gt;</code>). Holds the client and every request (<code>…Input</code>) and answer (<code>…Output</code>) struct.'],
    svcsdktypes: ['sdk', 'Package nickname for the <b>AWS SDK’s nested types</b> (<code>aws-sdk-go-v2/service/&lt;svc&gt;/types</code>). Same names as the svcapitypes structs, but these are what actually get sent to AWS.'],
    svcresource: ['gen', 'Package nickname for this controller’s <code>pkg/resource</code> package: shared helpers used by all resources in the controller.'],
    ackv1alpha1: ['rt', 'Package nickname for types every ACK controller shares: <code>ResourceMetadata</code>, <code>Condition</code>, <code>AWSResourceName</code> (an ARN), <code>AWSAccountID</code>, <code>AWSRegion</code>, and annotation names.'],
    acktypes: ['rt', 'Package nickname for the ACK runtime’s <b>interfaces</b>: <code>AWSResource</code>, <code>AWSResourceManager</code>, <code>AWSResourceDescriptor</code>, <code>Reconciler</code>… Generated code implements them.'],
    ackcompare: ['rt', 'Package nickname for compare helpers: <code>Delta</code>, <code>HasNilDifference</code>, <code>SliceStringPEqual</code>… Used to find what changed between two resources.'],
    ackerr: ['rt', 'Package nickname for ACK’s standard errors, such as <code>NotFound</code> and <code>Terminal</code>. The runtime checks for these to decide what to do next.'],
    ackerrors: ['rt', 'Same package as <code>ackerr</code> (ACK’s standard errors), under a different nickname.'],
    acktags: ['rt', 'Package nickname for ACK’s tag helpers. Converts between ACK’s tag format and each AWS service’s tag format.'],
    ackrtlog: ['rt', 'Package nickname for ACK logging. Usually <code>rlog := ackrtlog.FromContext(ctx)</code>.'],
    ackrequeue: ['rt', 'Package nickname for “try again later” helpers. <code>ackrequeue.NeededAfter(err, d)</code> asks the runtime to check again after <code>d</code>, without counting it as a failure.'],
    ackmetrics: ['rt', 'Package nickname for Prometheus metrics, e.g. <code>RecordAPICall</code> counts every AWS call.'],
    ackcondition: ['rt', 'Package nickname for helpers that set status conditions such as <code>ACK.ResourceSynced</code> and <code>ACK.Terminal</code>.'],
    ackcfg: ['rt', 'Package nickname for the controller’s settings and command-line flags (<code>ackcfg.Config</code>).'],
    ackrt: ['rt', 'Package nickname for the ACK runtime itself: the main loop that every controller runs.'],
    ackutil: ['rt', 'Package nickname for small helper functions shared by ACK controllers.'],
    metav1: ['k8s', 'Package nickname for standard Kubernetes types: <code>ObjectMeta</code> (name, namespace, labels…), <code>TypeMeta</code>, <code>Time</code>.'],
    corev1: ['k8s', 'Package nickname for core Kubernetes types such as <code>Secret</code>, <code>ConfigMap</code>, <code>ObjectReference</code>.'],
    rtclient: ['k8s', 'Package nickname for the controller-runtime client, the library used to read and write Kubernetes objects.'],
    ctrlrt: ['k8s', 'Package nickname for controller-runtime, the Kubernetes framework the ACK runtime is built on.'],
    k8sctrlutil: ['k8s', 'Package nickname for controller-runtime helpers, mostly <code>AddFinalizer</code> and <code>RemoveFinalizer</code>.'],
    smithy: ['sdk', 'Package nickname for smithy-go, the base of the AWS SDK. <code>smithy.APIError</code> lets the code read the error code AWS returned.'],

    /* ---- short variable names ---- */
    r: ['gen', 'One resource, wrapped in the generated <code>resource</code> struct. In sdk.go every function takes <code>r *resource</code>. <code>r.ko</code> is the actual Kubernetes object.', { noScan: true, when: c => /\br\s*\*?resource\b|\br\.ko\b/.test(c.line) || c.next === '.ko' }],
    ko: ['gen', 'Short for <b>Kubernetes Object</b>. It’s the resource itself, the Go form of the user’s YAML (e.g. <code>*svcapitypes.Bucket</code>). A local variable <code>ko</code> is usually <code>r.ko.DeepCopy()</code> being filled in with what AWS returned.'],
    rm: ['gen', 'The <b>resource manager</b> (<code>*resourceManager</code>), the part that calls AWS for one kind of resource in one account and region. Most functions in sdk.go, manager.go and hooks.go are methods on <code>rm</code>.'],
    rr: ['rt', 'The runtime’s reconciler, kept inside <code>rm</code>. Generated code uses it to ask the runtime for things, like reading a Kubernetes Secret.'],
    rd: ['rt', 'The <b>resource descriptor</b>. It tells the runtime everything it can’t know on its own about this kind of resource: its Kind, an empty object, the finalizer name, how to compare two copies.', { noScan: true }],
    rmf: ['rt', 'The <b>resource manager factory</b>. Makes one <code>rm</code> per AWS account and region, and reuses it.'],
    sc: ['rt', 'The <b>service controller</b>. One per controller binary; it owns every resource’s reconciler.', { noScan: true, when: c => /\bsc\b.*(ServiceController|acktypes)|\.sc\b|\bsc\./.test(c.line) }],
    desired: ['rt', 'The resource <b>as the user wrote it</b>, read from Kubernetes. This is what the controller tries to make true in AWS.', { noScan: true }],
    latest: ['rt', 'The resource <b>as AWS last reported it</b> (the result of <code>ReadOne</code>). It’s also what gets saved back to Kubernetes at the end.', { noScan: true }],
    observed: ['rt', 'The result of reading the resource from AWS, before it’s named <code>latest</code>.', { noScan: true }],
    created: ['gen', 'The resource right after the create call, filled in with what AWS returned.', { noScan: true }],
    updated: ['gen', 'The resource right after the update call, filled in with what AWS returned.', { noScan: true }],
    delta: ['rt', 'The list of differences between <code>desired</code> and <code>latest</code> (<code>*ackcompare.Delta</code>). Check a field with <code>delta.DifferentAt("Spec.X")</code>.', { noScan: true }],
    a: ['gen', 'In <code>newResourceDelta(a, b)</code>: <code>a</code> is <b>desired</b> (what the user asked for).', { noScan: true, when: c => /delta/i.test(c.path) && /\ba\.ko\b/.test(c.line) }],
    b: ['gen', 'In <code>newResourceDelta(a, b)</code>: <code>b</code> is <b>latest</b> (what AWS has).', { noScan: true, when: c => /delta/i.test(c.path) && /\bb\.ko\b/.test(c.line) }],
    input: ['sdk', 'The <b>AWS request</b> being built, e.g. <code>*svcsdk.CreateBucketInput</code>. In custom code (hook templates) the request is always called <code>input</code>.', { noScan: true }],
    res: ['sdk', 'Inside <code>new…RequestPayload</code> functions: the <b>AWS request</b> being built, field by field.', { noScan: true, when: c => /RequestPayload|res\.[A-Z]|res :=/.test(c.line + c.fileHint) }],
    resp: ['sdk', 'The <b>answer from AWS</b>, e.g. <code>*svcsdk.GetBucketOutput</code>. The code copies its fields into <code>ko</code>.', { noScan: true }],
    rlog: ['rt', 'The logger for this request: <code>rlog := ackrtlog.FromContext(ctx)</code>.'],
    exit: ['rt', '<code>exit := rlog.Trace("rm.sdkFind")</code> logs “entering”, and <code>defer exit(err)</code> logs “leaving” plus any error.', { noScan: true, when: c => /exit/.test(c.line) && /Trace|defer exit/.test(c.line) }],
    sdkapi: ['sdk', 'The <b>AWS SDK client</b> for this service, kept on <code>rm</code>. <code>rm.sdkapi.SomeCall(ctx, input)</code> is the actual call to AWS.'],
    clientcfg: ['sdk', 'The AWS SDK configuration (credentials, region, retries) used to build <code>sdkapi</code>.'],
    cfg: ['rt', 'The controller’s settings (<code>ackcfg.Config</code>): flags, feature gates, watched namespaces…', { noScan: true }],

    /* ---- structs and interfaces ---- */
    resource: ['gen', 'Generated wrapper struct: <code>type resource struct { ko *svcapitypes.X }</code>. It exists so the shared runtime can treat every resource kind the same way (as an <code>acktypes.AWSResource</code>).', { noScan: true, when: c => /\*?resource\b/.test(c.line) && /(\*resource|resource\{|resource struct|\(r \*resource|\*resource\))/.test(c.line) }],
    resourceManager: ['gen', 'Generated struct that <b>calls AWS</b> for one kind of resource, in one account and region. Implements <code>acktypes.AWSResourceManager</code>. Usually named <code>rm</code>.'],
    resourceManagerFactory: ['gen', 'Generated struct that makes and caches one <code>resourceManager</code> per AWS account and region.'],
    resourceDescriptor: ['gen', 'Generated struct with no data, only methods. Tells the runtime about this kind of resource: its Kind, an empty object to load into, the finalizer name, how to compare. Implements <code>acktypes.AWSResourceDescriptor</code>.'],
    resourceIdentifiers: ['gen', 'Generated struct that reads the ARN, owner account and region from <code>Status.ACKResourceMetadata</code>.'],
    resourceReconciler: ['rt', 'The runtime’s main loop for one kind of resource: <code>Reconcile → reconcile → Sync</code>. It never sees the concrete type, only <code>AWSResource</code>.'],
    AWSResource: ['rt', 'Runtime interface for “one resource”, whatever its kind. The generated <code>*resource</code> implements it.'],
    AWSResourceManager: ['rt', 'Runtime interface with <code>ReadOne</code>, <code>Create</code>, <code>Update</code>, <code>Delete</code>, <code>LateInitialize</code>, <code>IsSynced</code>… The generated <code>*resourceManager</code> implements it.'],
    AWSResourceManagerFactory: ['rt', 'Runtime interface whose <code>ManagerFor(…)</code> returns a resource manager for a given account and region.'],
    AWSResourceDescriptor: ['rt', 'Runtime interface that describes a kind of resource (Kind, empty object, finalizer, compare). The generated <code>*resourceDescriptor</code> implements it.'],
    AWSResourceIdentifiers: ['rt', 'Runtime interface for reading a resource’s ARN, owner account and region.'],
    Reconciler: ['rt', 'Runtime interface handed to generated code (as <code>rr</code>) so it can call back into the runtime.', { noScan: true }],
    Delta: ['rt', 'A list of differences (<code>Difference{Path, A, B}</code>) between two resources.', { noScan: true }],
    DifferentAt: ['rt', '<code>delta.DifferentAt("Spec.X")</code> is true if field <code>Spec.X</code> (or anything inside it) changed. Custom update code uses it to decide which AWS calls to make.'],
    HasNilDifference: ['rt', 'True when exactly one of the two values is nil. Generated compare code checks this before looking deeper.'],
    Spec: ['k8s', 'Kubernetes convention: <b>what the user wants</b>. They write it in YAML under <code>spec:</code>. ACK builds its fields from the AWS create request.', { noScan: true }],
    Status: ['k8s', 'Kubernetes convention: <b>what actually exists</b>, written by the controller. ACK fills it from AWS’s answers. (Some resources also have a field literally named <code>Status</code> inside it, hence <code>.Status.Status</code>.)', { noScan: true }],
    ObjectMeta: ['k8s', 'Standard Kubernetes metadata: name, namespace, labels, annotations, finalizers, deletion time.'],
    TypeMeta: ['k8s', 'Standard Kubernetes <code>apiVersion</code> and <code>kind</code>.'],
    ACKResourceMetadata: ['rt', '<code>Status.ACKResourceMetadata</code>: the ARN, owner account ID and region. Every ACK resource has it.'],
    Conditions: ['rt', '<code>Status.Conditions</code>: a list of flags such as <code>ACK.ResourceSynced</code>, <code>ACK.Terminal</code>, <code>ACK.Recoverable</code>, <code>ACK.Advisory</code>.'],
    ResourceMetadata: ['rt', 'Type of <code>Status.ACKResourceMetadata</code>: ARN, owner account ID, region.'],
    AWSResourceName: ['rt', 'ACK’s type for an ARN (it’s just a string).'],
    FinalizerString: ['gen', 'The finalizer name, e.g. <code>finalizers.s3.services.k8s.aws/Bucket</code>. While it’s on the object, Kubernetes won’t fully delete it until ACK has deleted the AWS resource.'],
    GroupKind: ['k8s', 'The API group plus Kind, e.g. <code>s3.services.k8s.aws</code> + <code>Bucket</code>.', { noScan: true }],
    GroupVersionKind: ['k8s', 'API group, version and Kind together, e.g. <code>s3.services.k8s.aws/v1alpha1, Kind=Bucket</code>.'],
    DeepCopy: ['k8s', 'Makes a full independent copy, so changes don’t affect the original. Generated into <code>zz_generated.deepcopy.go</code>.'],

    /* ---- generated functions ---- */
    sdkFind: ['gen', 'Reads the resource from AWS (Get/Describe/List call) and copies the answer into a copy of <code>ko</code>. Returns <code>ackerr.NotFound</code> if it doesn’t exist yet. Called by <code>ReadOne</code>.'],
    sdkCreate: ['gen', 'Builds the create request from Spec, calls AWS, and copies the answer back into <code>ko</code>. Called by <code>Create</code>.'],
    sdkUpdate: ['gen', 'Called when <code>delta</code> isn’t empty. Builds the update request, calls AWS, copies the answer back. Takes <code>(desired, latest, delta)</code>.'],
    sdkDelete: ['gen', 'Calls the AWS delete API for the resource.'],
    newCreateRequestPayload: ['gen', 'Copies <code>r.ko.Spec</code>, one field at a time, into the AWS create request (<code>svcsdk.Create…Input</code>). This is where all the <code>f0f1…</code> variables come from.'],
    newDescribeRequestPayload: ['gen', 'Builds the AWS read-one request (Get/Describe) from the resource’s identifiers.'],
    newListRequestPayload: ['gen', 'Builds the AWS list request, used when the API has no single-resource read call.'],
    newUpdateRequestPayload: ['gen', 'Copies Spec into the AWS update request.'],
    newDeleteRequestPayload: ['gen', 'Builds the AWS delete request from the resource’s identifiers.'],
    newResourceDelta: ['gen', 'Generated compare function: walks every Spec field of <code>a</code> (desired) and <code>b</code> (latest) and records the paths that differ.'],
    requiredFieldsMissingFromReadOneInput: ['gen', 'True if the identifiers needed to read the resource (e.g. its ID) aren’t set yet, which means it hasn’t been created. <code>sdkFind</code> then returns NotFound without calling AWS.'],
    requiredFieldsMissingFromReadManyInput: ['gen', 'Same as the ReadOne version, for APIs that only have a list call.'],
    ReadOne: ['gen', 'Reads the current state from AWS. Returns <code>latest</code>.', { noScan: true }],
    LateInitialize: ['gen', 'When the user left a field empty and AWS picked a default, copy that default into Spec. Otherwise the controller would keep seeing a difference.'],
    lateInitializeFromReadOneOutput: ['gen', 'Copies AWS-chosen defaults into Spec fields the user left empty.'],
    incompleteLateInitialization: ['gen', 'True if some defaults haven’t come back from AWS yet, so late initialization should be retried.'],
    IsSynced: ['gen', 'Decides whether the resource is done (e.g. status is “ACTIVE”). Sets the <code>ACK.ResourceSynced</code> condition.'],
    EnsureTags: ['gen', 'Adds ACK’s default tags (like <code>services.k8s.aws/controller-version</code>) to the resource.'],
    FilterSystemTags: ['gen', 'Removes AWS/ACK system tags from Spec so they don’t show up as a difference.'],
    mirrorAWSTags: ['gen', 'Copies the AWS tags from one resource to another, so they’re ignored when comparing.'],
    ResolveReferences: ['gen', 'For every <code>…Ref</code> field, looks up the referenced Kubernetes resource and fills in its real ID or ARN.'],
    ClearResolvedReferences: ['gen', 'Removes the IDs/ARNs that <code>ResolveReferences</code> filled in, so they aren’t saved into the user’s Spec.'],
    validateReferenceFields: ['gen', 'Checks the user didn’t set both a field and its <code>…Ref</code> version at the same time.'],
    getReferencedResourceState: ['gen', 'Loads a referenced Kubernetes resource and checks it’s synced and not being deleted.'],
    setStatusDefaults: ['gen', 'Makes sure <code>Status.ACKResourceMetadata</code> and <code>Status.Conditions</code> aren’t nil.'],
    updateConditions: ['gen', 'Sets <code>ACK.Terminal</code> / <code>ACK.Recoverable</code> conditions based on the error.'],
    terminalAWSError: ['gen', 'True if the AWS error code is in <code>exceptions.terminal_codes</code> in generator.yaml: retrying won’t help.'],
    onError: ['gen', 'Updates conditions after an error, and returns the resource plus error to the runtime.'],
    onSuccess: ['gen', 'Updates conditions after a successful call.'],
    concreteResource: ['gen', 'Turns an <code>acktypes.AWSResource</code> back into the concrete <code>*resource</code>.'],
    ARNFromName: ['gen', 'Builds an ARN from a resource name, account and region.'],
    customUpdate: ['cfg', 'Hand-written update logic, named in generator.yaml (<code>update_operation.custom_method_name</code>). Used when one AWS update call isn’t enough.'],
    customPreCompare: ['cfg', 'Hand-written compare logic that runs before the generated one (<code>delta_pre_compare</code> hook).'],
    setQuantityFields: ['cfg', 'CloudFront-specific helper: CloudFront lists are <code>{Quantity, Items}</code>; this counts <code>Items</code> and sets <code>Quantity</code> before calling AWS.'],
    getIdempotencyToken: ['cfg', 'Makes a unique value so AWS can tell retries of the same create call apart.'],
    RecordAPICall: ['rt', 'Counts an AWS API call in the controller’s Prometheus metrics.'],
    NeededAfter: ['rt', 'Asks the runtime to check this resource again after a delay, without treating it as a failure.'],
    NotFound: ['rt', 'Standard error meaning “doesn’t exist in AWS yet”. The runtime reacts by calling Create.', { noScan: true }],
    Terminal: ['rt', 'Error / condition meaning “retrying won’t help”. The user must change the resource.', { noScan: true }],
    SetSynced: ['rt', 'Sets the <code>ACK.ResourceSynced</code> condition.'],
    AnnotationAdopted: ['rt', 'The annotation ACK adds when it takes over an AWS resource that already existed.'],

    /* ---- vocabulary ---- */
    CARM: ['rt', 'Cross-Account Resource Management: maps a namespace to an AWS account, so one controller can manage several accounts.'],
    shape: ['sdk', 'AWS’s word for a type in its API definition (struct, list, map, string…).', { noScan: true }],
    Ref: ['gen', 'A field ending in <code>Ref</code> points at another resource in the cluster instead of holding an ID. ACK looks it up and fills in the real value.', { noScan: true }],
  };

  // generator.yaml keys (only in generator.yaml files)
  const CFG = {
    resources: 'Settings per resource kind (e.g. <code>resources.Bucket</code>).',
    operations: 'Settings per AWS API call (e.g. <code>operations.GetBucket</code>): which resource it belongs to, its type, output wrapper.',
    ignore: 'Things the generator should skip: resource names, operations, field paths or shapes.',
    field_paths: 'List of fields to skip, as <code>Shape.Field</code> paths.',
    shape_names: 'List of AWS shapes (types) to skip.',
    resource_names: 'List of AWS resources to skip, or (under operations) which resource an operation belongs to.',
    renames: 'Rename fields, e.g. make <code>BucketName</code> just <code>Name</code> in Spec.',
    fields: 'Settings per field of this resource.',
    is_read_only: 'Put this field in Status (read-only) instead of Spec.',
    is_primary_key: 'This field identifies the resource in AWS (used to read, update, delete it).',
    is_arn_primary_key: 'The ARN identifies the resource in AWS.',
    is_required: 'Force the field to be required (or not) in the CRD schema.',
    is_immutable: 'The user can’t change this field after creation. Changing it sets a Terminal condition.',
    is_secret: 'The value comes from a Kubernetes Secret (<code>SecretKeyReference</code>) instead of plain text.',
    is_ignored: 'Don’t compare this field when looking for differences.',
    is_arn: 'This field holds an ARN.',
    is_owner_account_id: 'This field holds the owner’s AWS account ID.',
    late_initialize: 'Copy the AWS-chosen default into Spec if the user left this empty (with retry backoff).',
    min_backoff_seconds: 'Shortest wait before retrying late initialization.',
    max_backoff_seconds: 'Longest wait before retrying late initialization.',
    compare: 'How to compare this field (e.g. <code>is_ignored</code>).',
    references: 'Let users point at another Kubernetes resource (adds a <code>…Ref</code> field).',
    resource: 'Under references: which kind of resource this field refers to.',
    service_name: 'Under references: the controller that owns the referenced resource, if it’s a different service.',
    path: 'Under references: the field of the referenced resource to copy, e.g. <code>Status.ACKResourceMetadata.ARN</code>.',
    hooks: 'Custom code to paste into the generated code at named spots (e.g. <code>sdk_create_post_build_request</code>).',
    template_path: 'File with the custom code, relative to <code>templates/</code>.',
    code: 'Inline custom code (a single line), instead of a template file.',
    exceptions: 'How to treat AWS errors.',
    terminal_codes: 'AWS error codes that mean “retrying won’t help”. They set <code>ACK.Terminal</code>.',
    errors: 'Map an HTTP status code to the AWS error code meaning “not found”.',
    synced: 'When is the resource done? E.g. <code>Status.Status in [ACTIVE]</code> sets ACK.ResourceSynced.',
    when: 'Conditions for <code>synced</code>: a field path plus allowed values.',
    in: 'Allowed values for a <code>synced.when</code> condition.',
    from: 'Take this field from another operation’s input/output instead of the create call.',
    operation: 'Under <code>from</code>: the AWS operation to take the field from.',
    type: 'Field type for a custom field, e.g. <code>string</code>, <code>[]*string</code>.',
    print: 'Show this field as a column in <code>kubectl get</code>.',
    tags: 'How tags work for this resource (or <code>ignore: true</code> if it has none).',
    output_wrapper_field_path: 'AWS’s answer is wrapped in one extra field; look inside it (e.g. <code>Distribution</code>).',
    input_wrapper_field_path: 'The AWS request wraps its fields in one extra field.',
    operation_type: 'Override what kind of call this is: <code>CREATE</code>, <code>READ_ONE</code>, <code>READ_MANY</code>, <code>UPDATE</code>, <code>DELETE</code>.',
    update_operation: 'How updates work, e.g. <code>custom_method_name: customUpdate</code>.',
    find_operation: 'How reads work, e.g. a custom read function.',
    list_operation: 'How the list call is used, e.g. <code>match_fields</code> to pick the right item.',
    match_fields: 'Fields used to pick this resource out of a list result.',
    custom_method_name: 'Name of a hand-written Go function to use instead of the generated one.',
    reconcile: 'How often to re-check the resource (<code>requeue_on_success_seconds</code>).',
    requeue_on_success_seconds: 'Re-check the resource this often even when nothing changed, to catch changes made outside Kubernetes.',
    is_adoptable: 'Whether existing AWS resources can be adopted.',
    set: 'Rules for copying fields from AWS answers into the resource (e.g. <code>ignore: true</code> to skip one).',
    method: 'Under <code>set</code>: which method this applies to (Create, ReadOne, Update…).',
    custom_field: 'Add a field that isn’t in the AWS API.',
    list_of: 'Custom field type: a list of this shape.',
    map_of: 'Custom field type: a map of this shape.',
    documentation: 'Extra text added to field documentation in the CRD.',
    unpack_attributes_map: 'For APIs that use a generic <code>Attributes</code> map (SNS, SQS): turn each attribute into its own field.',
    sdk_names: 'Override the SDK names the generator uses.',
    model_name: 'The AWS API model name, if different from the service name.',
    prefix_config: 'Prefixes on Spec/Status field names.',
    nil_equals_zero_value: 'When comparing, treat “not set” the same as zero/empty.',
    go_tag: 'Extra Go struct tag added to this field.',
    short_names: 'Short names for <code>kubectl get</code>.',
    delete_operation: 'How deletes work, e.g. a custom delete function.',
    is_attribute: 'This field lives in the generic Attributes map.',
    is_iam_policy: 'This field holds an IAM policy document; compare it as JSON.',
    is_document: 'This field holds a JSON document; compare it as JSON.',
    empty_shapes: 'Shapes that have no fields.',
    custom_shapes: 'Define shapes that aren’t in the AWS model.',
    add_age_column: 'Show an AGE column in <code>kubectl get</code>.',
    add_synced_column: 'Show a SYNCED column in <code>kubectl get</code>.',
    pre_delete_sync: 'Sync the resource once more before deleting it.',
    omit_unchanged_fields: 'Only send changed fields in the update call.',
  };
  for (const [k, v] of Object.entries(CFG)) {
    if (!D[k]) D[k] = ['cfg', `<b>generator.yaml</b>: ${v}`, { when: c => /generator\.yaml/.test(c.path) }];
    else D['cfg:' + k] = ['cfg', `<b>generator.yaml</b>: ${v}`];
  }

  // Exact hook names that aren't covered by the sdk_* pattern
  const HOOKS = {
    delta_pre_compare: 'in <code>newResourceDelta</code>, before the generated compare.',
    delta_post_compare: 'in <code>newResourceDelta</code>, after the generated compare.',
    late_initialize_pre_read_one: 'in late initialization, before reading the resource.',
    late_initialize_post_read_one: 'in late initialization, after reading the resource.',
    references_pre_resolve: 'before <code>…Ref</code> fields are resolved.',
    references_post_resolve: 'after <code>…Ref</code> fields are resolved.',
    ensure_tags: 'replaces the generated <code>EnsureTags</code>.',
    sync_tags: 'custom tag syncing.',
    convert_tags: 'custom tag conversion.',
    sdk_file_end: 'at the very end of sdk.go (good place for helper functions).',
    pre_set_resource_identifiers: 'before identifiers (from adoption) are copied in.',
    post_set_resource_identifiers: 'after identifiers (from adoption) are copied in.',
    pre_populate_resource_from_annotation: 'before fields are filled from the adoption annotation.',
    post_populate_resource_from_annotation: 'after fields are filled from the adoption annotation.',
    new_resource_manager_client_options: 'when the AWS SDK client is built (extra client options).',
  };

  /* ------------------------------------------------------------------ *
   *  Pattern rules (for names that aren't in the dictionary)
   * ------------------------------------------------------------------ */
  const OPS = { create: 'sdkCreate', read_one: 'sdkFind (read one)', read_many: 'sdkFind (list)', update: 'sdkUpdate', delete: 'sdkDelete', get_attributes: 'sdkFind (GetAttributes)' };
  const WHEN = {
    pre_build_request: 'at the start, <b>before</b> the AWS request is built',
    post_build_request: '<b>after</b> the AWS request (<code>input</code>) is built, before calling AWS. Good for changing <code>input</code>',
    post_request: 'right <b>after</b> the AWS call returns (<code>resp</code>, <code>err</code> are set)',
    pre_set_output: 'after the AWS call, <b>before</b> its answer is copied into <code>ko</code>',
    post_set_output: '<b>after</b> AWS’s answer is copied into <code>ko</code>. Good for fixing up <code>ko</code>',
  };

  function decodeF(word) {
    const parts = word.match(/f\d+|elem|iter/g) || [];
    let depth = 0;
    const rows = parts.map(p => {
      if (p === 'elem') return '<code>elem</code> a new entry for the list above (added at the end of the loop)';
      if (p === 'iter') return '<code>iter</code> the loop item: one entry of the list being copied from';
      depth++;
      return `<code>${p}</code> field #${p.slice(1)} of ${depth === 1 ? 'the top level (Spec, the request, or AWS’s answer)' : 'the struct above'}`;
    });
    return 'A <b>made-up temporary name</b> from the code generator. Each piece is one step deeper:<ol>' +
      rows.map(r => `<li>${r}</li>`).join('') +
      '</ol>Shortcut: look at the line where it’s created. The next few lines say <code>' + esc(word) + '.Field = …</code>, which tells you the field name.';
  }

  function lowerCamel(w) {
    if (/^[A-Z0-9]+$/.test(w)) return w.toLowerCase();
    const m = w.match(/^([A-Z]+)([A-Z][a-z].*)$/);
    return m ? m[1].toLowerCase() + m[2] : w[0].toLowerCase() + w.slice(1);
  }

  /* ------------------------------------------------------------------ *
   *  Lookup: word + context → explanation
   * ------------------------------------------------------------------ */
  function lookup(word, ctx) {
    const repo = repoInfo() || {};
    const svc = repo.svc || '<svc>';
    const chain = ctx.chain;                       // e.g. ['r','ko','Spec'] for r.ko.Spec.Word
    const prev = chain[chain.length - 1] || '';
    const links = [];
    let here = '';

    // 1. Context from what comes right before the dot
    if (prev === 'svcsdktypes') {
      links.push([`pkg.go.dev: types.${word}`, `https://pkg.go.dev/github.com/aws/aws-sdk-go-v2/service/${svc}/types#${word}`]);
      return out(word, 'sdk', `An <b>AWS SDK type</b> for ${esc(svc)}. This is the AWS-side version of <code>${esc(word)}</code>; this controller usually has a matching <code>svcapitypes.${esc(word)}</code> that holds the user’s YAML.`, links);
    }
    if (prev === 'svcsdk') {
      links.push([`pkg.go.dev: ${word}`, `https://pkg.go.dev/github.com/aws/aws-sdk-go-v2/service/${svc}#${word}`]);
      let m;
      if ((m = word.match(/^(\w+)Input$/))) return out(word, 'sdk', `The <b>request</b> sent to the AWS <code>${esc(m[1])}</code> API call.`, links);
      if ((m = word.match(/^(\w+)Output$/))) return out(word, 'sdk', `The <b>answer</b> from the AWS <code>${esc(m[1])}</code> API call.`, links);
      if (word === 'Client') return out(word, 'sdk', `The AWS SDK client for ${esc(svc)}. Kept on <code>rm.sdkapi</code>.`, links);
      return out(word, 'sdk', `Part of the AWS SDK package for ${esc(svc)}.`, links);
    }
    if (prev === 'sdkapi') {
      links.push([`pkg.go.dev: Client.${word}`, `https://pkg.go.dev/github.com/aws/aws-sdk-go-v2/service/${svc}#Client.${word}`]);
      return out(word, 'sdk', `The actual <b>call to the AWS ${esc(word)} API</b>. Its request type is <code>svcsdk.${esc(word)}Input</code> and its answer is <code>svcsdk.${esc(word)}Output</code>.`, links);
    }
    if (prev === 'svcapitypes' || /^[a-z0-9]+apitypes$/.test(prev)) {
      const owner = prev === 'svcapitypes' ? repo.repo : prev.replace(/apitypes$/, '') + '-controller';
      links.push([`pkg.go.dev: ${word}`, `https://pkg.go.dev/github.com/aws-controllers-k8s/${owner}/apis/v1alpha1#${word}`]);
      return out(word, 'gen', `A <b>generated Kubernetes-side type</b> from ${esc(owner)} (<code>apis/v1alpha1</code>). It mirrors the AWS type of the same name, but holds the user’s YAML.`, links);
    }
    if (PKG[prev]) {
      links.push([`pkg.go.dev: ${prev}.${word}`, `https://pkg.go.dev/${PKG[prev]}#${word}`]);
      const e = D[word];
      const base = e ? e[1] : `Part of <code>${esc(PKG[prev])}</code>.`;
      return out(word, e ? e[0] : catOfPkg(prev), base, links);
    }

    // 2. Spec / Status field paths
    const si = Math.max(chain.lastIndexOf('Spec'), chain.lastIndexOf('Status'));
    if (si >= 0 && /^[A-Z]/.test(word) && !D[word]) {
      const root = chain[si];
      const tail = chain.slice(si + 1).concat(word);
      const yaml = root.toLowerCase() + '.' + tail.map(lowerCamel).join('.');
      here = `<div class="here">YAML: <code>${esc(yaml)}</code></div>`;
      if (/Ref$/.test(word)) {
        return out(word, 'gen', `A <b>reference field</b>. Instead of an ID, the user points at another resource in the cluster (by name). ACK looks it up and fills in <code>${esc(word.replace(/Ref$/, ''))}</code> for them.` + here, links);
      }
      return out(word, 'gen', root === 'Spec'
        ? `A field of <b>Spec</b> (what the user asks for). Its name comes from the AWS API field of the same name.` + here
        : `A field of <b>Status</b> (what AWS reports back). The controller fills it from AWS’s answers; users don’t set it.` + here, links);
    }

    // 2b. Fields of the AWS request / answer
    if (/^[A-Z]/.test(word) && !D[word] && /^(resp|input|res|resp\w*)$/.test(chain[0] || '')) {
      const isResp = /^resp/.test(chain[0]);
      return out(word, 'sdk', isResp
        ? `A field of <b>AWS’s answer</b> (<code>${esc(chain.concat(word).join('.'))}</code>). The generated code copies it into <code>ko.Spec</code> or <code>ko.Status</code>.`
        : `A field of the <b>AWS request</b> being built (<code>${esc(chain.concat(word).join('.'))}</code>). The generated code fills it from <code>ko.Spec</code>.`, links);
    }

    // 3. Name patterns
    let m;
    if (/^f\d+(?:f\d+|elem|iter)*$/.test(word)) return out(word, 'gen', decodeF(word), links);
    if ((m = word.match(/^sdk_(create|read_one|read_many|update|delete|get_attributes)_(pre_build_request|post_build_request|post_request|pre_set_output|post_set_output)$/))) {
      return out(word, 'cfg', `A <b>custom code hook</b>. Code from this template is pasted into <code>${OPS[m[1]]}</code> ${WHEN[m[2]]}.<div class="here">Files: <code>templates/hooks/&lt;resource&gt;/${esc(word)}.go.tpl</code>, enabled in generator.yaml under <code>hooks:</code></div>`, links);
    }
    if ((m = word.match(/^sdk_(create|read_one|read_many|update|delete|get_attributes)_(pre_build_request|post_build_request|post_request|pre_set_output|post_set_output)\.go$/))) {
      return lookup(word.replace(/\.go$/, ''), ctx);
    }
    if (HOOKS[word]) return out(word, 'cfg', `A <b>custom code hook</b>: code pasted ${HOOKS[word]}`, links);
    if ((m = word.match(/^([a-z0-9]+)apitypes$/)) && word !== 'svcapitypes') {
      links.push([`${m[1]}-controller on GitHub`, `https://github.com/aws-controllers-k8s/${m[1]}-controller`]);
      return out(word, 'gen', `Package nickname for <b>another controller’s resource types</b> (<code>${esc(m[1])}-controller/apis/v1alpha1</code>). Usually imported for <code>…Ref</code> fields that point at a ${esc(m[1].toUpperCase())} resource.`, links);
    }
    if ((m = word.match(/^resolveReferenceFor(\w+)$/))) return out(word, 'gen', `Looks up the resource named in <code>…${esc(m[1])}Ref</code> and fills in its real ID/ARN in the <code>${esc(m[1])}</code> field.`, links);
    if ((m = word.match(/^getReferencedResourceState_(\w+)$/))) return out(word, 'gen', `Loads the referenced <code>${esc(m[1])}</code> resource from the cluster and checks it’s synced and not being deleted.`, links);
    if ((m = word.match(/^ConditionType(\w+)$/))) return out(word, 'rt', `The <code>ACK.${esc(m[1])}</code> condition type in <code>Status.Conditions</code>.`, links);

    // 4. Dictionary
    if (/generator\.yaml/.test(ctx.path) && D['cfg:' + word]) {
      const e = D['cfg:' + word];
      return out(word, e[0], e[1], links);
    }
    const e = D[word];
    if (e) {
      const opt = e[2] || {};
      if (opt.when && !opt.when(ctx)) return null;
      return out(word, e[0], e[1], links);
    }
    return null;
  }
  function catOfPkg(p) {
    if (/^ack/.test(p)) return 'rt';
    if (p === 'smithy' || p === 'aws') return 'sdk';
    return 'k8s';
  }
  function out(word, cat, html, links) { return { word, cat, html, links: links || [] }; }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ------------------------------------------------------------------ *
   *  "Go to definition" links
   *  Fetches source files from raw.githubusercontent.com (allowed by GitHub's
   *  CSP and CORS) and finds the line where a name is defined.
   * ------------------------------------------------------------------ */
  // Exported names in the ACK runtime repo: { pkgDir: { file: [names] } }.
  // Built from runtime@8738001. Files can move between versions; if a name isn't
  // found in its file, the link falls back to the package folder.
  const RTMAP = {"apis/core/v1alpha1":{"annotations.go":["AnnotationAdopted","AnnotationAdoptionFields","AnnotationAdoptionPolicy","AnnotationDefaultRegion","AnnotationDeletionPolicy","AnnotationEndpointURL","AnnotationIgnoreFieldDrift","AnnotationOwnerAccountID","AnnotationPrefix","AnnotationReadOnly","AnnotationRegion","AnnotationTeamID"],"common.go":["AWSAccountID","AWSPartition","AWSRegion","AWSResourceName","FieldExportOutputType","FieldExportOutputTypeConfigMap","FieldExportOutputTypeSecret","TeamID"],"conditions.go":["Condition","ConditionType","ConditionTypeAdopted","ConditionTypeAdvisory","ConditionTypeIAMRoleSelected","ConditionTypeLateInitialized","ConditionTypeReady","ConditionTypeRecoverable","ConditionTypeReferencesResolved","ConditionTypeResourceSynced","ConditionTypeTerminal"],"deletion_policy.go":["DeletionPolicy","DeletionPolicy.Set","DeletionPolicy.String","DeletionPolicy.Type","DeletionPolicyDelete","DeletionPolicyRetain"],"field_export.go":["FieldExport","FieldExportList","FieldExportSpec","FieldExportStatus","FieldExportTarget"],"groupversion_info.go":["AddToScheme","GroupVersion","SchemeBuilder"],"iam_role_selector.go":["GroupVersionKind","IAMRoleSelector","IAMRoleSelectorList","IAMRoleSelectorSpec","IAMRoleSelectorStatus","LabelSelector","NamespaceSelector"],"identifiers.go":["AWSIdentifiers","AWSResourceReference","AWSResourceReferenceWrapper","NamespacedResource","ResourceFieldSelector","ResourceWithMetadata"],"resource_metadata.go":["ResourceMetadata"],"secret.go":["SecretKeyReference"],"types.go":["PartialObjectMeta"],"zz_generated.deepcopy.go":["AWSIdentifiers.DeepCopy","AWSIdentifiers.DeepCopyInto","AWSResourceReference.DeepCopy","AWSResourceReference.DeepCopyInto","AWSResourceReferenceWrapper.DeepCopy","AWSResourceReferenceWrapper.DeepCopyInto","Condition.DeepCopy","Condition.DeepCopyInto","FieldExport.DeepCopy","FieldExport.DeepCopyInto","FieldExport.DeepCopyObject","FieldExportList.DeepCopy","FieldExportList.DeepCopyInto","FieldExportList.DeepCopyObject","FieldExportSpec.DeepCopy","FieldExportSpec.DeepCopyInto","FieldExportStatus.DeepCopy","FieldExportStatus.DeepCopyInto","FieldExportTarget.DeepCopy","FieldExportTarget.DeepCopyInto","GroupVersionKind.DeepCopy","GroupVersionKind.DeepCopyInto","IAMRoleSelector.DeepCopy","IAMRoleSelector.DeepCopyInto","IAMRoleSelector.DeepCopyObject","IAMRoleSelectorList.DeepCopy","IAMRoleSelectorList.DeepCopyInto","IAMRoleSelectorList.DeepCopyObject","IAMRoleSelectorSpec.DeepCopy","IAMRoleSelectorSpec.DeepCopyInto","IAMRoleSelectorStatus.DeepCopy","IAMRoleSelectorStatus.DeepCopyInto","LabelSelector.DeepCopy","LabelSelector.DeepCopyInto","NamespaceSelector.DeepCopy","NamespaceSelector.DeepCopyInto","NamespacedResource.DeepCopy","NamespacedResource.DeepCopyInto","PartialObjectMeta.DeepCopy","PartialObjectMeta.DeepCopyInto","ResourceFieldSelector.DeepCopy","ResourceFieldSelector.DeepCopyInto","ResourceMetadata.DeepCopy","ResourceMetadata.DeepCopyInto","ResourceWithMetadata.DeepCopy","ResourceWithMetadata.DeepCopyInto","SecretKeyReference.DeepCopy","SecretKeyReference.DeepCopyInto"]},"pkg/compare":{"delta.go":["Delta","Delta.Add","Delta.DifferentAt","Delta.DifferentExcept","NewDelta"],"difference.go":["Difference"],"document.go":["DocumentEqual"],"iam_policy.go":["IAMPolicyDocumentEqual"],"map.go":["MapStringStringEqual","MapStringStringPEqual"],"meta.go":["MetaV1ObjectEqual"],"nil.go":["HasNilDifference","IsNil","IsNotNil"],"path.go":["NewPath","Path","Path.Contains","Path.ContainsFold","Path.MarshalJSON","Path.Pop","Path.Push"],"reporter.go":["DiffItem","DiffItem.String","Reporter","Reporter.PopStep","Reporter.PushStep","Reporter.Report","Reporter.String"],"secret_reference.go":["CompareSecretKeyReferences","SecretKeyReferenceEqual","SliceSecretKeyReferenceEqual"],"slice.go":["SliceStringEqual","SliceStringPEqual"],"tags.go":["GetTagsDifference"],"zero.go":["IsNilEqualsZero","IsZeroEqualsNil","IsZeroValue"]},"pkg/condition":{"condition.go":["AdvisoryWithReason","AllOfType","Clear","FailedReferenceResolutionMessage","FirstOfType","IAMRoleSelected","IAMRoleSelectedMessage","IAMRoleSelectedReason","LateInitializationInProgress","LateInitialized","NotManagedMessage","NotManagedReason","NotSyncedMessage","Ready","Recoverable","ReferencesResolved","RemoveReferencesResolved","SetAdvisory","SetIAMRoleSelected","SetLateInitialized","SetReady","SetRecoverable","SetReferencesResolved","SetSynced","SetTerminal","Synced","SyncedMessage","Terminal","TerminalMessage","UnavailableIAMRoleMessage","UnknownSyncedMessage","WithReferencesResolvedCondition","WithTerminalCondition"]},"pkg/config":{"config.go":["Config","Config.BindFlags","Config.GetReconcileResourceMaxConcurrency","Config.GetReconcileResources","Config.GetWatchNamespaces","Config.ParseReconcileResourceResyncSeconds","Config.ParseWatchSelectors","Config.SetAWSAccountInfo","Config.SetupLogger","Config.Validate"],"option.go":["Option","WithGVKs"]},"pkg/errors":{"error.go":["AWSError","AWSRequestFailure","AdoptedResourceNotFound","HTTPStatusCode","IsPostCreateError","MissingNameIdentifier","NewReadOneFailAfterCreate","NewTerminalError","NilResourceManagerFactory","NotAdoptable","NotFound","NotImplemented","PostCreateError","PostCreateError.Error","PostCreateError.Unwrap","ReadOneFailedAfterCreate","ReadOnlyResourceNotFound","ResourceManagerFactoryNotFound","SecretNotFound","SecretTypeNotSupported","TemporaryOutOfSync","Terminal","TerminalError","TerminalError.Error","TerminalError.Unwrap","WrapPostCreateError"],"field_export.go":["FieldExportInvalidPath","FieldExportMissingConfigMap","FieldExportMissingSecret","FieldExportPathDoesNotExist","FieldExportQueryFailed","FieldExportResourceNotSynced"],"resource_reference.go":["ResourceReferenceAndIDNotSupported","ResourceReferenceAndIDNotSupportedFor","ResourceReferenceCrossNamespaceNotAllowed","ResourceReferenceCrossNamespaceNotAllowedFor","ResourceReferenceMissingTargetField","ResourceReferenceMissingTargetFieldFor","ResourceReferenceNotSynced","ResourceReferenceNotSyncedFor","ResourceReferenceOrIDRequired","ResourceReferenceOrIDRequiredFor","ResourceReferenceTerminal","ResourceReferenceTerminalFor"]},"pkg/featuregate":{"features.go":["Alpha","Beta","Feature","FeatureGates","FeatureGates.GetFeature","FeatureGates.GetFeatureNames","FeatureGates.IsEnabled","FeatureStage","GA","GetDefaultFeatureGates","GetFeatureGatesWithOverrides","IAMRoleSelector","IgnoreFieldDrift","ReadOnlyResources","ResourceAdoption","ServiceLevelCARM","TeamLevelCARM"]},"pkg/metrics":{"metrics.go":["Metrics","Metrics.Collectors","Metrics.RecordAPICall","NewMetrics"]},"pkg/requeue":{"requeue.go":["DefaultRequeueAfterDuration","Needed","NeededAfter","NoRequeue","NoRequeue.Error","NoRequeue.Unwrap","None","RequeueNeeded","RequeueNeeded.Error","RequeueNeeded.Unwrap","RequeueNeededAfter","RequeueNeededAfter.Duration","RequeueNeededAfter.Error","RequeueNeededAfter.Unwrap"]},"pkg/runtime":{"config.go":["clientWithUserAgent.Do","serviceController.NewAWSConfig"],"field_export_reconciler.go":["NewFieldExportReconcilerForAWSResource","NewFieldExportReconcilerForFieldExport","NewFieldExportReconcilerWithClient","NewFieldExportResourceReconcilerWithClient","UnstructuredConverter","fieldExportReconciler.BindControllerManager","fieldExportReconciler.GetFieldExportsForResource","fieldExportReconciler.Reconcile","fieldExportReconciler.Sync","fieldExportResourceReconciler.BindControllerManager","fieldExportResourceReconciler.Reconcile"],"ignore_field_drift.go":["HasIgnoreFieldDrift","IgnoreFieldDriftPaths"],"reconciler.go":["NewReconciler","NewReconcilerWithClient","reconciler.SecretValueFromReference","reconciler.WriteToSecret","resourceReconciler.BindControllerManager","resourceReconciler.GroupVersionKind","resourceReconciler.HandleReconcileError","resourceReconciler.Reconcile","resourceReconciler.Sync"],"registry.go":["NewRegistry","Registry","Registry.GetResourceManagerFactories","Registry.RegisterResourceManagerFactory"],"resource_reference.go":["ValidateCrossNamespaceReference","ValidateCrossNamespaceReferenceString"],"service_controller.go":["NamespaceKubeNodeLease","NamespaceKubePublic","NamespaceKubeSystem","NewServiceController","serviceController.BindControllerManager","serviceController.GetFieldExportInstalled","serviceController.GetMetadata","serviceController.GetReconcilers","serviceController.GetResourceManagerFactories","serviceController.WithLogger","serviceController.WithPrometheusRegistry","serviceController.WithResourceManagerFactories"],"tags.go":["ACKResourceTagFormats","GetDefaultTags","MissingImageTagValue"],"util.go":["AdoptionPolicy","AdoptionPolicy_Adopt","AdoptionPolicy_AdoptOrCreate","ExtractAdoptionFields","GetAdoptionPolicy","IsAdopted","IsManagedBy","IsReadOnly","IsSynced","KROVersion","LabelKroOwned","LabelKroVersion","LabelManagedBy","NeedAdoption","OperationType_MetadataSpec","OperationType_Status"]},"pkg/runtime/cache":{"account.go":["ACKRoleAccountMap","ACKRoleTeamMap","CARMMap","CARMMap.GetValue","CARMMap.Run","ErrCARMConfigMapNotFound","ErrEmptyValue","ErrKeyNotFound","NewCARMMapCache"],"cache.go":["Caches","Caches.Run","Caches.Stop","Caches.WaitForCachesToSync","Config","New"],"namespace.go":["NamespaceCache","NamespaceCache.GetDefaultRegion","NamespaceCache.GetDeletionPolicy","NamespaceCache.GetEndpointURL","NamespaceCache.GetLabels","NamespaceCache.GetOwnerAccountID","NamespaceCache.GetTeamID","NamespaceCache.HasSynced","NamespaceCache.Run","NewNamespaceCache"]},"pkg/runtime/iamroleselector":{"cache.go":["Cache","Cache.GetMatchingSelectors","Cache.GetSelector","Cache.HasSynced","Cache.ListSelectors","Cache.Matches","Cache.Run","Cache.WaitForCacheSync","NewCache"],"matcher.go":["MatchContext","Matches"]},"pkg/runtime/log":{"context.go":["ContextKey","FromContext"],"noop.go":["NoopLogger","voidLogger.Debug","voidLogger.Enter","voidLogger.Exit","voidLogger.Info","voidLogger.IsDebugEnabled","voidLogger.Trace","voidLogger.WithValues"],"resource.go":["AdaptFieldExport","AdaptResource","DebugFieldExport","DebugResource","InfoFieldExport","InfoResource","NewResourceLogger","ResourceLogger","ResourceLogger.Debug","ResourceLogger.Enter","ResourceLogger.Exit","ResourceLogger.Info","ResourceLogger.IsDebugEnabled","ResourceLogger.Trace","ResourceLogger.WithValues"]},"pkg/tags":{"tag_format.go":["ControllerVersionTagFormat","KROVersionTagFormat","ManagedByTagFormat","NamespaceTagFormat","ResourceKindTagFormat","ResourceNameTagFormat","ServiceAliasTagFormat"],"tags.go":["Merge","NewTags","Tags"]},"pkg/types":{"aws_resource.go":["AWSResource","AWSResource.DeepCopy","AWSResource.Identifiers","AWSResource.IsBeingDeleted","AWSResource.MetaObject","AWSResource.PopulateResourceFromAnnotation","AWSResource.RuntimeObject","AWSResource.SetIdentifiers","AWSResource.SetObjectMeta","AWSResource.SetStatus"],"aws_resource_descriptor.go":["AWSResourceDescriptor","AWSResourceDescriptor.Delta","AWSResourceDescriptor.EmptyRuntimeObject","AWSResourceDescriptor.GroupVersionKind","AWSResourceDescriptor.IsManaged","AWSResourceDescriptor.MarkAdopted","AWSResourceDescriptor.MarkManaged","AWSResourceDescriptor.MarkUnmanaged","AWSResourceDescriptor.ResourceFromRuntimeObject"],"aws_resource_descriptor_pre_delete.go":["AWSResourceDescriptorWithPreDeleteDelta","AWSResourceDescriptorWithPreDeleteDelta.DeltaForPreDelete"],"aws_resource_identifiers.go":["AWSResourceIdentifiers","AWSResourceIdentifiers.ARN","AWSResourceIdentifiers.OwnerAccountID","AWSResourceIdentifiers.Partition","AWSResourceIdentifiers.Region"],"aws_resource_manager.go":["AWSResourceManager","AWSResourceManager.ARNFromName","AWSResourceManager.Create","AWSResourceManager.Delete","AWSResourceManager.EnsureTags","AWSResourceManager.FilterSystemTags","AWSResourceManager.IsSynced","AWSResourceManager.LateInitialize","AWSResourceManager.ReadOne","AWSResourceManager.Update","AWSResourceManagerFactory","AWSResourceManagerFactory.IsAdoptable","AWSResourceManagerFactory.ManagerFor","AWSResourceManagerFactory.RequeueOnSuccessSeconds","AWSResourceManagerFactory.ResourceDescriptor"],"aws_resource_reconciler.go":["AWSResourceReconciler","AWSResourceReconciler.BindControllerManager","AWSResourceReconciler.GroupVersionKind","AWSResourceReconciler.HandleReconcileError","AWSResourceReconciler.Sync"],"condition_manager.go":["ConditionManager","ConditionManager.Conditions","ConditionManager.ReplaceConditions"],"field_export_reconciler.go":["FieldExportReconciler","FieldExportReconciler.BindControllerManager","FieldExportReconciler.GetFieldExportsForResource","FieldExportReconciler.Sync"],"logger.go":["Logger","Logger.Debug","Logger.Enter","Logger.Exit","Logger.Info","Logger.IsDebugEnabled","Logger.WithValues"],"reconciler.go":["Reconciler","Reconciler.SecretValueFromReference","Reconciler.WriteToSecret"],"reference_manager.go":["ReferenceEnsurer","ReferenceEnsurer.EnsureReferences","ReferenceManager","ReferenceManager.ClearResolvedReferences","ReferenceManager.ResolveReferences"],"service_controller.go":["ServiceController","ServiceController.BindControllerManager","ServiceController.GetMetadata","ServiceController.GetReconcilers","ServiceController.GetResourceManagerFactories","ServiceController.NewAWSConfig","ServiceController.WithLogger","ServiceController.WithPrometheusRegistry","ServiceController.WithResourceManagerFactories","ServiceControllerMetadata","VersionInfo"],"tracer.go":["TraceExiter","Tracer","Tracer.Trace"]},"pkg/util":{"address.go":["GetHostPort"],"in.go":["InStringPs","InStrings"]},"pkg/webhook":{"registry.go":["GetWebhooks","RegisterWebhook"],"webhook.go":["New","Webhook","Webhook.UID","WebhookType","WebhookTypeConversion","WebhookTypeUnknown"]}};

  const RAW = 'https://raw.githubusercontent.com/';
  const textCache = new Map();
  function getText(repo, ref, path) {
    const url = `${RAW}${repo}/${ref}/${path}`;
    if (!textCache.has(url)) {
      textCache.set(url, fetch(url).then(r => (r.ok ? r.text() : null)).catch(() => null));
    }
    return textCache.get(url);
  }
  const ghBlob = (repo, ref, path, line) => `https://github.com/${repo}/blob/${ref}/${path}${line ? '#L' + line : ''}`;
  const ghTree = (repo, ref, path) => `https://github.com/${repo}/tree/${ref}/${path}`;
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function currentRef() {
    const m = location.pathname.match(/^\/[^/]+\/[^/]+\/(?:blob|tree|blame|edit)\/([^/]+)/);
    return m ? m[1] : 'HEAD';
  }
  function resFromPath() {
    const p = location.pathname;
    const m = p.match(/\/pkg\/resource\/([a-z0-9_]+)\//) || p.match(/\/templates\/hooks\/([a-z0-9_]+)\//) ||
      p.match(/\/apis\/v1alpha1\/([a-z0-9_]+)\.go/);
    if (m && !/^(types|enums|doc|groupversion_info|zz_generated|annotation)/.test(m[1])) return m[1];
    return null;
  }
  const snake = s => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase();

  // Facts about the repo we're in: ref, dependency versions, a resource to use
  const repoCtxCache = new Map();
  function repoCtx() {
    const r = repoInfo();
    const ref = currentRef();
    const key = r.full + '@' + ref;
    if (!repoCtxCache.has(key)) {
      repoCtxCache.set(key, (async () => {
        let useRef = ref;
        let gomod = await getText(r.full, ref, 'go.mod');
        if (gomod == null && ref !== 'HEAD') { useRef = 'HEAD'; gomod = await getText(r.full, 'HEAD', 'go.mod'); }
        const mods = {};
        (gomod || '').replace(/^\s*(?:require\s+)?([\w.\-/]+)\s+(v[\w.\-+]+)/gm, (_, p, v) => { mods[p] = v; });
        let genVer = null, firstRes = null;
        if (r.svc) {
          const meta = await getText(r.full, useRef, 'apis/v1alpha1/ack-generate-metadata.yaml');
          const mm = meta && meta.match(/^\s+version:\s*(v\S+)/m);
          genVer = mm && mm[1];
          const main = await getText(r.full, useRef, 'cmd/controller/main.go');
          const rm = main && main.match(/\/pkg\/resource\/([a-z0-9_]+)"/);
          firstRes = rm && rm[1];
        }
        return { ...r, ref: useRef, mods, genVer, firstRes };
      })());
    }
    return repoCtxCache.get(key);
  }
  const runtimeRef = rc => (rc.repo === 'runtime' && rc.owner === 'aws-controllers-k8s') ? rc.ref : (rc.mods['github.com/aws-controllers-k8s/runtime'] || 'main');
  const codegenRef = rc => (rc.repo === 'code-generator') ? rc.ref : (rc.genVer || 'main');
  const sdkRef = rc => rc.svc && rc.mods[`github.com/aws/aws-sdk-go-v2/service/${rc.svc}`]
    ? `service/${rc.svc}/${rc.mods[`github.com/aws/aws-sdk-go-v2/service/${rc.svc}`]}` : 'main';

  function lineOf(text, re) {
    const m = re.exec(text);
    return m ? text.slice(0, m.index).split('\n').length : null;
  }
  // Where is Go name `name` defined in this file?
  function findGo(text, name, { recv, funcOnly } = {}) {
    const n = escRe(name);
    const res = [];
    if (recv) res.push(new RegExp(`^func \\(\\w+ \\*?${escRe(recv)}\\) ${n}[\\[(]`, 'm'));
    res.push(new RegExp(`^func (?:\\([^)]*\\) )?${n}[\\[(]`, 'm'));
    if (!funcOnly) {
      res.push(new RegExp(`^type ${n}\\b`, 'm'));
      res.push(new RegExp(`^(?:var|const) ${n}\\b`, 'm'));
      res.push(new RegExp(`^\\t${n}\\b(?!\\s*(?::=|,|\\())`, 'm')); // inside a var/const/type block
    }
    for (const re of res) { const l = lineOf(text, re); if (l) return l; }
    return null;
  }
  // A few lines of source around a definition: its doc comment, then the
  // definition itself up to the closing brace (at most PREVIEW_MAX lines).
  const PREVIEW_MAX = 14;
  function makePreview(text, line, { maxDoc = 5, max = PREVIEW_MAX } = {}) {
    if (text == null || !line) return null;
    const all = text.split('\n');
    let start = line - 1;
    while (start > 0 && start > line - 1 - maxDoc && /^\s*\/\//.test(all[start - 1])) start--;   // doc comment
    const out = [];
    let depth = 0, opened = false;
    for (let i = start; i < all.length && out.length < max; i++) {
      const ln = all[i];
      out.push(ln);
      if (i < line - 1) continue;
      const code = ln.replace(/\/\/.*$/, '').replace(/"(?:[^"\\]|\\.)*"|`[^`]*`/g, '');
      for (const ch of code) { if (ch === '{' || ch === '(') { depth++; opened = true; } else if (ch === '}' || ch === ')') depth--; }
      if (i === line - 1 && !opened && !/[{(]\s*$/.test(code)) break;  // one-line field / const
      if (opened && depth <= 0) break;
    }
    const truncated = start + out.length < all.length && depth > 0;
    return { start: start + 1, defLine: line, lines: out, truncated };
  }

  // Outline of a Go file: package doc comment + exported top-level definitions
  function makeOutline(text) {
    if (text == null) return null;
    const all = text.split('\n');
    const lines = [], nums = [];
    const pk = all.findIndex(l => /^package \w+/.test(l));
    if (pk >= 0) {
      let st = pk;
      while (st > 0 && /^\/\//.test(all[st - 1]) && pk - st < 3) st--;
      for (let i = st; i <= pk; i++) { lines.push(all[i]); nums.push(i + 1); }
    }
    all.forEach((l, i) => {
      if (lines.length >= PREVIEW_MAX + 4) return;
      if (/^func (\([^)]*\) )?[A-Z]\w*[\[(]/.test(l) || /^type [A-Z]\w* /.test(l)) {
        lines.push(l.replace(/\s*\{\s*$/, '')); nums.push(i + 1);
      }
    });
    if (lines.length <= 1) return null;
    return { nums, lines, defLine: 0, truncated: false, text };
  }
  async function outlineLink(repo, ref, path, label) {
    const t = await getText(repo, ref, path);
    if (t == null) return null;
    return [label, ghBlob(repo, ref, path), makeOutline(t)];
  }

  async function linkTo(repo, ref, path, finder, label) {
    const t = await getText(repo, ref, path);
    if (t == null) return null;
    const line = finder ? finder(t) : null;
    if (finder && !line) return null;
    const short = repo.replace(/^aws-controllers-k8s\//, '').replace(/^aws\//, '');
    return [label || `${short}/${path}${line ? ':' + line : ''}`, ghBlob(repo, ref, path, line), makePreview(t, line)];
  }

  // Runtime: find which package + file defines `name` (or `Type.name`)
  function rtFind(name, pkgDir) {
    const hits = [];
    for (const [pkg, files] of Object.entries(RTMAP)) {
      if (pkgDir && pkg !== pkgDir) continue;
      for (const [file, names] of Object.entries(files)) {
        if (names.includes(name)) hits.push({ pkg, file, name, exact: true });
        else for (const n of names) if (n.endsWith('.' + name)) hits.push({ pkg, file, name, recv: n.split('.')[0] });
      }
    }
    hits.sort((a, b) => (b.exact ? 1 : 0) - (a.exact ? 1 : 0) || (a.pkg === 'pkg/types' ? -1 : 0));
    return hits;
  }
  async function runtimeLinks(rc, name, pkgDir) {
    const ref = runtimeRef(rc);
    const hits = rtFind(name, pkgDir).slice(0, 2);
    const out = [];
    for (const h of hits) {
      const path = `${h.pkg}/${h.file}`;
      let l = await linkTo('aws-controllers-k8s/runtime', ref, path, t => {
        if (h.recv) {
          const iface = lineOf(t, new RegExp(`^type ${escRe(h.recv)} interface`, 'm'));
          if (iface) {
            const rest = t.split('\n').slice(iface);
            const i = rest.findIndex(ln => new RegExp(`^\\t${escRe(name)}\\(`).test(ln));
            if (i >= 0) return iface + 1 + i;
          }
          return findGo(t, name, { recv: h.recv, funcOnly: true });
        }
        return findGo(t, name);
      });
      if (!l) l = [`runtime/${h.pkg}/`, ghTree('aws-controllers-k8s/runtime', ref, h.pkg)];
      out.push(l);
    }
    return out;
  }

  // Generated per-resource files: pkg/resource/<res>/...
  const GEN_FILES = ['sdk.go', 'manager.go', 'delta.go', 'resource.go', 'references.go', 'descriptor.go', 'identifiers.go', 'manager_factory.go', 'tags.go', 'hooks.go'];
  const GEN_DEFS = {
    r: ['resource.go', /^type resource struct/m],
    ko: ['resource.go', /^\tko \*/m],
    resource: ['resource.go', /^type resource struct/m],
    rm: ['manager.go', /^type resourceManager struct/m],
    rr: ['manager.go', /^\trr /m],
    sdkapi: ['manager.go', /^\tsdkapi /m],
    clientcfg: ['manager.go', /^\tclientcfg /m],
    cfg: ['manager.go', /^\tcfg /m],
    resourceManager: ['manager.go', /^type resourceManager struct/m],
    resourceManagerFactory: ['manager_factory.go', /^type resourceManagerFactory struct/m],
    resourceDescriptor: ['descriptor.go', /^type resourceDescriptor struct/m],
    resourceIdentifiers: ['identifiers.go', /^type resourceIdentifiers struct/m],
    FinalizerString: ['descriptor.go', /^\tFinalizerString\b/m],
    GroupKind: ['descriptor.go', /^\tGroupKind\b/m],
    a: ['delta.go', /^func newResourceDelta\(/m],
    b: ['delta.go', /^func newResourceDelta\(/m],
  };
  const RT_DEFS = {
    desired: ['pkg/runtime/reconciler.go', /^func \(r \*resourceReconciler\) Sync\(/m],
    latest: ['pkg/runtime/reconciler.go', /^func \(r \*resourceReconciler\) Sync\(/m],
    observed: ['pkg/runtime/reconciler.go', /^func \(r \*resourceReconciler\) Sync\(/m],
    rd: ['pkg/runtime/reconciler.go', /^\trd\s/m],
    rmf: ['pkg/runtime/reconciler.go', /^\trmf\s/m],
    sc: ['pkg/runtime/reconciler.go', /^\tsc\s/m],
    resourceReconciler: ['pkg/runtime/reconciler.go', /^type resourceReconciler struct/m],
    delta: ['pkg/compare/delta.go', /^type Delta struct/m],
    rlog: ['pkg/runtime/log/log.go', /^func FromContext\(/m],
  };
  const HOOK_TPL = name => {
    if (/^sdk_update_/.test(name)) return 'templates/pkg/resource/sdk_update.go.tpl';
    if (/^sdk_read_one_/.test(name)) return 'templates/pkg/resource/sdk_find_read_one.go.tpl';
    if (/^sdk_read_many_/.test(name)) return 'templates/pkg/resource/sdk_find_read_many.go.tpl';
    if (/^sdk_get_attributes_/.test(name)) return 'templates/pkg/resource/sdk_find_get_attributes.go.tpl';
    if (/^sdk_/.test(name)) return 'templates/pkg/resource/sdk.go.tpl';
    if (/^delta_/.test(name)) return 'templates/pkg/resource/delta.go.tpl';
    if (/^references_/.test(name)) return 'templates/pkg/resource/references.go.tpl';
    if (/tags/.test(name) && /convert/.test(name)) return 'templates/pkg/resource/tags.go.tpl';
    if (/identifiers|annotation/.test(name)) return 'templates/pkg/resource/resource.go.tpl';
    return 'templates/pkg/resource/manager.go.tpl';
  };
  const CFG_FILES = ['pkg/config/resource.go', 'pkg/config/field.go', 'pkg/config/operation.go', 'pkg/config/config.go', 'pkg/config/documentation.go'];

  // Walk r.ko.Spec.A.B.C through the generated Go structs to C's definition
  async function specFieldLink(rc, res, chain, word) {
    const si = Math.max(chain.lastIndexOf('Spec'), chain.lastIndexOf('Status'));
    const root = chain[si];
    const path = chain.slice(si + 1).concat(word);
    const files = [`apis/v1alpha1/${res}.go`, 'apis/v1alpha1/types.go'];
    const texts = await Promise.all(files.map(f => getText(rc.full, rc.ref, f)));
    const structIn = (typeName) => {
      for (let i = 0; i < files.length; i++) {
        const t = texts[i]; if (!t) continue;
        const re = new RegExp(`^type ${escRe(typeName)} struct \\{\\n([\\s\\S]*?)^\\}`, 'm');
        const m = re.exec(t); if (!m) continue;
        const start = t.slice(0, m.index).split('\n').length;
        const fields = {};
        m[1].split('\n').forEach((ln, j) => {
          const f = ln.match(/^\t(\w+)\s+((?:\*|\[\]\*?|map\[[^\]]+\]\*?)*)([\w.]+)/);
          if (f) fields[f[1]] = { type: f[3], line: start + 1 + j };
        });
        return { file: files[i], fields, text: t };
      }
      return null;
    };
    const rt = texts[0] && texts[0].match(new RegExp(`^type (\\w+${root}) struct`, 'm'));
    if (!rt) return null;
    let st = structIn(rt[1]);
    for (let i = 0; st && i < path.length; i++) {
      const f = st.fields[path[i]];
      if (!f) return null;
      if (i === path.length - 1) {
        const pv = makePreview(st.text, f.line);
        const ft = structIn(f.type);   // also show the field's own type, if it's a struct here
        if (pv && ft) { const tl = lineOf(ft.text, new RegExp(`^type ${escRe(f.type)} struct`, 'm')); const p2 = makePreview(ft.text, tl); if (p2) { pv.lines.push('', ...p2.lines); pv.extra = { start: p2.start, at: pv.lines.length - p2.lines.length }; } }
        return [`${path[i]} in ${st.file.replace('apis/v1alpha1/', '')}:${f.line} (type ${f.type})`, ghBlob(rc.full, rc.ref, st.file, f.line), pv];
      }
      if (f.type.includes('.')) return null; // runtime / k8s type, stop
      st = structIn(f.type);
    }
    return null;
  }

  const defCache = new Map();
  function findDefs(word, ctx) {
    const r = repoInfo();
    if (!r) return Promise.resolve([]);
    const key = [r.full, currentRef(), resFromPath(), ctx.chain.join('.'), word, /generator\.yaml$/.test(location.pathname) ? ctx.lineNo : ''].join('|');
    if (!defCache.has(key)) defCache.set(key, findDefsUncached(word, ctx).catch(() => []));
    return defCache.get(key);
  }
  async function findDefsUncached(word, ctx) {
    const rc = await repoCtx();
    const chain = ctx.chain;
    const prev = chain[chain.length - 1] || '';
    const res = resFromPath() || rc.firstRes;
    const resNote = resFromPath() ? '' : (res ? ` (example: ${res})` : '');
    const out = [];
    const push = l => { if (l) out.push(l); };
    const svc = rc.svc;

    // qualified names: pkg.Name
    if (prev === 'svcsdktypes' && svc) {
      for (const f of ['types.go', 'enums.go', 'errors.go']) {
        const l = await linkTo('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/types/${f}`, t => findGo(t, word, { }));
        if (l) { push(l); break; }
      }
      return out;
    }
    if ((prev === 'svcsdk' || prev === 'sdkapi') && svc) {
      const m = word.match(/^(\w+?)(Input|Output)$/);
      if (prev === 'svcsdk' && m) push(await linkTo('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/api_op_${m[1]}.go`, t => findGo(t, word)));
      else if (prev === 'sdkapi') push(await linkTo('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/api_op_${word}.go`, t => findGo(t, word, { recv: 'Client', funcOnly: true })));
      else if (word === 'Client' || word === 'NewFromConfig') push(await linkTo('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/api_client.go`, t => findGo(t, word)));
      return out;
    }
    if (prev === 'svcapitypes' || /^[a-z0-9]+apitypes$/.test(prev)) {
      let repo = rc.full, ref = rc.ref;
      if (prev !== 'svcapitypes') {
        const other = prev.replace(/apitypes$/, '') + '-controller';
        repo = `aws-controllers-k8s/${other}`;
        ref = rc.mods[`github.com/aws-controllers-k8s/${other}`] || 'main';
      }
      for (const f of [`${snake(word)}.go`, 'types.go', 'enums.go']) {
        const l = await linkTo(repo, ref, `apis/v1alpha1/${f}`, t => findGo(t, word));
        if (l) { push(l); break; }
      }
      return out;
    }
    if (PKG[prev] && PKG[prev].startsWith('github.com/aws-controllers-k8s/runtime/')) {
      const pkgDir = PKG[prev].replace('github.com/aws-controllers-k8s/runtime/', '');
      out.push(...await runtimeLinks(rc, word, pkgDir));
      return out;
    }

    // Spec / Status themselves → the generated <Kind>Spec / <Kind>Status struct
    if ((word === 'Spec' || word === 'Status') && svc && res) {
      push(await linkTo(rc.full, rc.ref, `apis/v1alpha1/${res}.go`, t => lineOf(t, new RegExp(`^type \\w+${word} struct`, 'm'))));
      if (out.length) return out;
    }

    // r.ko.Spec.X.Y → the field in apis/v1alpha1
    if (/^[A-Z]/.test(word) && (chain.includes('Spec') || chain.includes('Status')) && res) {
      push(await specFieldLink(rc, res, chain, word));
      if (out.length) return out;
    }

    // package nicknames themselves
    const apiTypesLinks = async (repo, ref, name) => {
      const res2 = (repo === rc.full && res) ? res : null;
      const l = [];
      if (res2) l.push(await outlineLink(repo, ref, `apis/v1alpha1/${res2}.go`, `${name}/apis/v1alpha1/${res2}.go`));
      l.push(await outlineLink(repo, ref, 'apis/v1alpha1/groupversion_info.go', `${name}/apis/v1alpha1/groupversion_info.go`));
      l.push([`${name}/apis/v1alpha1/ (folder)`, ghTree(repo, ref, 'apis/v1alpha1')]);
      return l.filter(Boolean);
    };
    if (word === 'svcapitypes') return apiTypesLinks(rc.full, rc.ref, rc.repo);
    if (word === 'svcsdk' && svc) return [
      await outlineLink('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/api_client.go`, `aws-sdk-go-v2/service/${svc}/api_client.go`),
      [`aws-sdk-go-v2/service/${svc}/ (folder)`, ghTree('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}`)]].filter(Boolean);
    if (word === 'svcsdktypes' && svc) return [
      await outlineLink('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/types/types.go`, `aws-sdk-go-v2/service/${svc}/types/types.go`),
      [`aws-sdk-go-v2/service/${svc}/types/ (folder)`, ghTree('aws/aws-sdk-go-v2', sdkRef(rc), `service/${svc}/types`)]].filter(Boolean);
    if (PKG[word] && PKG[word].startsWith('github.com/aws-controllers-k8s/runtime/')) {
      const dir = PKG[word].replace('github.com/aws-controllers-k8s/runtime/', '');
      const ref = runtimeRef(rc);
      const files = Object.entries(RTMAP[dir] || {}).sort((a, b) => b[1].length - a[1].length).map(([f]) => f);
      const base = dir.split('/').pop();
      const main = files.find(f => f === base + '.go') || files.find(f => f === 'doc.go') || files[0];
      const l = [];
      for (const f of [main, ...files.filter(f => f !== main)].slice(0, 3)) {
        if (f) l.push(await outlineLink('aws-controllers-k8s/runtime', ref, `${dir}/${f}`, `runtime/${dir}/${f}`));
      }
      l.push([`runtime/${dir}/ (folder)`, ghTree('aws-controllers-k8s/runtime', ref, dir)]);
      return l.filter(Boolean);
    }
    const om = word.match(/^([a-z0-9]+)apitypes$/);
    if (om && word !== 'svcapitypes') {
      const other = om[1] + '-controller';
      return apiTypesLinks(`aws-controllers-k8s/${other}`, rc.mods[`github.com/aws-controllers-k8s/${other}`] || 'main', other);
    }

    // custom code hooks
    if (/^sdk_|^delta_|^late_initialize_|^references_|_tags$|^ensure_tags$|identifiers$|annotation$|client_options$/.test(word) && (HOOKS[word] || /^sdk_(create|read_one|read_many|update|delete|get_attributes)_/.test(word))) {
      if (svc && /generator\.yaml$/.test(location.pathname) && ctx.lineNo) {
        // in generator.yaml the hook's template_path is on the next line(s)
        const y = await getText(rc.full, rc.ref, location.pathname.split('/').slice(5).join('/'));
        const after = y && y.split('\n').slice(ctx.lineNo - 1, ctx.lineNo + 3).join('\n');
        const tm = after && after.match(/template_path:\s*["']?([^\s"']+)/);
        if (tm) { const tt = await getText(rc.full, rc.ref, `templates/${tm[1]}`); push([`this repo: templates/${tm[1]}`, ghBlob(rc.full, rc.ref, `templates/${tm[1]}`), tt && { start: 1, defLine: 0, lines: tt.split('\n').slice(0, PREVIEW_MAX), truncated: tt.split('\n').length > PREVIEW_MAX }]); }
      } else if (svc && resFromPath()) {
        const p = `templates/hooks/${res}/${word}.go.tpl`;
        const t = await getText(rc.full, rc.ref, p);
        if (t != null) push([`this repo: ${p}`, ghBlob(rc.full, rc.ref, p), { start: 1, defLine: 0, lines: t.split('\n').slice(0, PREVIEW_MAX), truncated: t.split('\n').length > PREVIEW_MAX }]);
      }
      push(await linkTo('aws-controllers-k8s/code-generator', codegenRef(rc), HOOK_TPL(word),
        t => lineOf(t, new RegExp(`"${escRe(word)}"`, 'm')), null));
      return out;
    }

    // generator.yaml keys
    if (/generator\.yaml/.test(location.pathname) && CFG[word]) {
      for (const f of CFG_FILES) {
        const l = await linkTo('aws-controllers-k8s/code-generator', codegenRef(rc), f, t => lineOf(t, new RegExp(`json:"${escRe(word)}[,"]`, 'm')));
        if (l) { push(l); break; }
      }
      return out;
    }

    // well-known generated names
    if (svc && res && GEN_DEFS[word]) {
      const [f, re] = GEN_DEFS[word];
      const l = await linkTo(rc.full, rc.ref, `pkg/resource/${res}/${f}`, t => lineOf(t, re));
      if (l) { l[0] += resNote; push(l); }
      return out;
    }
    if (RT_DEFS[word]) {
      const [f, re] = RT_DEFS[word];
      push(await linkTo('aws-controllers-k8s/runtime', runtimeRef(rc), f, t => lineOf(t, re)));
      return out;
    }
    if (/^(?:resolveReferenceFor\w+|getReferencedResourceState_\w+)$/.test(word) && svc && res) {
      const l = await linkTo(rc.full, rc.ref, `pkg/resource/${res}/references.go`, t => findGo(t, word, { funcOnly: true }));
      if (l) { l[0] += resNote; push(l); }
      return out;
    }
    // generated functions / types in pkg/resource/<res>/
    if (svc && res && D[word] && D[word][0] === 'gen' && /^[a-z]/.test(word) || svc && res && /^(sdk|new|custom|set|get|requeue|late|incomplete|update|terminal|on|mirror|validate|concrete|required)/.test(word)) {
      for (const f of GEN_FILES) {
        const l = await linkTo(rc.full, rc.ref, `pkg/resource/${res}/${f}`, t => findGo(t, word, { funcOnly: true }));
        if (l) { l[0] += resNote; push(l); return out; }
      }
    }
    // exported generated methods/types (ReadOne, Create, LateInitialize, IsSynced…)
    if (svc && res && /^[A-Z]/.test(word)) {
      for (const f of GEN_FILES) {
        const l = await linkTo(rc.full, rc.ref, `pkg/resource/${res}/${f}`, t => findGo(t, word, { funcOnly: true }));
        if (l) { l[0] += resNote; push(l); break; }
      }
    }
    // runtime names (interfaces, types, functions)
    if (/^[A-Z]/.test(word) && !(D[word] && /^(k8s|sdk)$/.test(D[word][0]))) out.push(...await runtimeLinks(rc, word));
    return out.slice(0, 3);
  }

  /* ------------------------------------------------------------------ *
   *  Finding the word under the mouse (without touching GitHub's DOM)
   * ------------------------------------------------------------------ */
  const CODE_SEL = [
    '.react-code-lines', '.react-file-line', '.react-code-text',      // new file viewer
    '.blob-code', '.blob-code-inner',                                  // classic file/diff viewer
    '.diff-text-inner', '.diff-text', '[class*="diff-text"]',          // new PR diff viewer
    'pre', 'code', '.highlight', 'table.highlight',                    // markdown, gists
  ].join(',');
  const LINE_SEL = '.react-file-line, .blob-code-inner, .diff-text-inner, td.blob-code';
  const WORD_CH = /[A-Za-z0-9_]/;

  function rawCaret(x, y) {
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      return p ? { node: p.offsetNode, offset: p.offset } : null;
    }
    if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      return r ? { node: r.startContainer, offset: r.startOffset } : null;
    }
    return null;
  }

  // a real text node on the page (not the hidden text inside a <textarea>/<input>)
  function isPageText(c) {
    return !!(c && c.node && c.node.nodeType === 3 && c.node.getRootNode() === document &&
      c.node.parentElement && !c.node.parentElement.closest('textarea, input'));
  }
  const inRect = (x, y, rects) => rects.some(r => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1);

  // GitHub's file view puts a transparent <textarea> (and an empty overlay div) on top
  // of the code, so the normal "text under the mouse" lookup finds nothing. Fallback:
  // list everything stacked under the mouse, find the code line, then find the word
  // in that line whose box contains the mouse.
  function wordUnderOverlay(x, y) {
    const stack = document.elementsFromPoint(x, y);
    let lineEl = stack.find(el => el.matches && el.matches(LINE_SEL));
    if (!lineEl) {
      // the code lines ignore the mouse (pointer-events: none), so find the block that
      // contains them, then pick the line by position
      const box = stack.slice(0, 8).find(el => el.querySelector && el.querySelector(LINE_SEL));
      if (box) {
        for (const ln of box.querySelectorAll(LINE_SEL)) {
          const r = ln.getBoundingClientRect();
          if (y >= r.top && y < r.bottom && x >= r.left - 2 && x <= r.right + 2) { lineEl = ln; break; }
        }
      }
    }
    if (!lineEl) return null;
    const tw = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
    const re = /[A-Za-z0-9_]+/g;
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(n.data))) {
        const r = document.createRange();
        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        if (inRect(x, y, [...r.getClientRects()])) return { node: n, s: m.index, e: m.index + m[0].length, range: r };
      }
    }
    return null;
  }

  function findWord(x, y) {
    const c = rawCaret(x, y);
    if (isPageText(c)) {
      const node = c.node, text = node.data;
      let s = c.offset, e = c.offset;
      while (s > 0 && WORD_CH.test(text[s - 1])) s--;
      while (e < text.length && WORD_CH.test(text[e])) e++;
      if (e > s) {
        const range = document.createRange();
        range.setStart(node, s); range.setEnd(node, e);
        if (inRect(x, y, [...range.getClientRects()])) return { node, s, e, range };
      }
      return null;
    }
    return wordUnderOverlay(x, y);
  }

  function wordAt(x, y) {
    const f = findWord(x, y);
    if (!f) return null;
    const { node, s, e, range } = f;
    const text = node.data;
    const el = node.parentElement;
    if (!el || el.closest('#ack-glossary-host')) return null;
    const inCode = !!el.closest(CODE_SEL) || /mono|courier|menlo|consolas/i.test(getComputedStyle(el).fontFamily);
    return { word: text.slice(s, e), node, s, e, range, el, inCode, ...lineContext(node, s, e, el) };
  }

  // Text of the current line, and the dotted chain before the word (r.ko.Spec. → ['r','ko','Spec'])
  function lineContext(node, s, e, el) {
    const lineEl = el.closest(LINE_SEL) || el.closest('pre, code, p, li, td, div') || el;
    let before = '', after = '', found = false;
    const tw = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n === node) { before += n.data.slice(0, s); after += n.data.slice(e); found = true; }
      else if (!found) before += n.data;
      else after += n.data;
      if (after.length > 300) break;
    }
    before = before.slice(before.lastIndexOf('\n') + 1);
    const nl = after.indexOf('\n');
    if (nl >= 0) after = after.slice(0, nl);
    const cm = before.match(/((?:[A-Za-z_][A-Za-z0-9_]*\s*\.\s*)+)$/);
    const chain = cm ? cm[1].split('.').map(t => t.trim()).filter(Boolean) : [];
    const nextM = after.match(/^\s*(\.[A-Za-z_]\w*)/);
    const ln = el.closest('[data-line-number]');
    const lc = el.closest('[id^="LC"]');
    const lineNo = ln ? +ln.dataset.lineNumber : (lc ? +lc.id.slice(2) : null);
    return { chain, line: before + node.data.slice(s, e) + after, next: nextM ? nextM[1] : '', lineNo };
  }

  /* ------------------------------------------------------------------ *
   *  Tooltip (in a shadow root, so GitHub's CSS can't touch it)
   * ------------------------------------------------------------------ */
  const host = document.createElement('div');
  host.id = 'ack-glossary-host';
  host.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
  <style>
    /* ---------- "specimen card" ---------- */
    .tip{
      --paper:#fbf8f1; --ink:#1d1b17; --muted:#6f685b; --rule:#e4dccb; --chip:#f1ebdd;
      --well:#1c1a16; --well-ink:#ece6d8; --well-dim:#7f786a; --well-rule:#2f2c26;
      --serif: ui-serif, "New York", "Iowan Old Style", Charter, Georgia, serif;
      --mono: ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      position:fixed; display:none; pointer-events:auto;
      width:max-content; min-width:300px; max-width:540px;
      overflow-y:auto; overscroll-behavior:contain;
      color:var(--ink); background:var(--paper);
      border:1px solid var(--rule); border-radius:3px;
      box-shadow: 7px 7px 0 -1px color-mix(in srgb, var(--c) 30%, transparent),
                  0 18px 40px -14px rgba(20,16,8,.45), 0 2px 6px rgba(20,16,8,.08);
      font:13px/1.55 var(--sans);
    }
    .tip[data-theme=dark]{
      --paper:#1b1a17; --ink:#ece6d8; --muted:#a39b8b; --rule:#37332c; --chip:#26241f;
      --well:#100f0d; --well-ink:#ece6d8; --well-dim:#6f685b; --well-rule:#24221d;
      box-shadow: 7px 7px 0 -1px color-mix(in srgb, var(--c) 38%, transparent),
                  0 18px 44px -12px rgba(0,0,0,.7);
    }
    .tip[data-theme=dark] .well{box-shadow:inset 0 0 0 1px #34302a}
    .tip[data-theme=dark] .tab.on{border-color:#34302a; border-bottom-color:var(--well)}
    .tip.show{display:flex; animation:card-in .16s cubic-bezier(.2,.8,.2,1) both}
    @keyframes card-in{from{opacity:0; transform:translateY(5px) scale(.985)} to{opacity:1; transform:none}}

    /* the coloured spine with the vertical label */
    .spine{flex:none; width:22px; background:var(--c); position:sticky; top:0; align-self:stretch;
      display:flex; align-items:flex-start; justify-content:center; padding-top:12px;
      transform-origin:top; animation:spine-in .28s .04s cubic-bezier(.2,.8,.2,1) both}
    .spine span{writing-mode:vertical-rl; transform:rotate(180deg); font:700 9.5px/1 var(--mono);
      letter-spacing:.22em; text-transform:uppercase; color:#fff; white-space:nowrap; opacity:.95}
    @keyframes spine-in{from{transform:scaleY(.2); opacity:.3} to{transform:none; opacity:1}}
    .main{flex:1; min-width:0; padding:11px 14px 9px 14px}

    /* header */
    .crumbs{font:11px/1.4 var(--mono); color:var(--muted); margin-bottom:3px; overflow-wrap:anywhere}
    .crumbs i{font-style:normal; opacity:.55; margin:0 3px}
    .crumbs b{color:var(--c); font-weight:600}
    .w{margin:0; font:700 17px/1.2 var(--mono); letter-spacing:-.01em; color:var(--ink); overflow-wrap:anywhere}
    .w::after{content:""; display:block; width:28px; height:2px; background:var(--c); margin-top:6px; border-radius:2px}
    .kind{font:italic 12px/1.3 var(--serif); color:var(--muted); margin-top:6px}

    /* body */
    .body{margin-top:8px; font:13.5px/1.55 var(--serif); color:var(--ink); max-width:62ch}
    .body b{font-weight:700}
    code{font:11.5px var(--mono); background:var(--chip); padding:1px 5px; border-radius:3px;
      border:1px solid color-mix(in srgb, var(--rule) 70%, transparent); overflow-wrap:anywhere}
    ol{margin:6px 0 6px 0; padding-left:20px} li{margin:2px 0}
    .here{margin-top:8px; font:12px var(--sans); color:var(--muted)}
    a{color:inherit; text-decoration:none}
    .ext{margin-top:8px; display:flex; flex-wrap:wrap; gap:6px}
    .ext a{font:11.5px var(--mono); padding:2px 8px; border:1px solid var(--rule); border-radius:99px; color:var(--muted)}
    .ext a:hover{color:var(--ink); border-color:var(--c)}

    /* definitions */
    .defs{margin-top:11px; padding-top:9px; border-top:1px solid var(--rule)}
    .dhead{display:flex; justify-content:space-between; align-items:baseline; gap:10px; margin-bottom:6px}
    .dhead .t{font:700 9.5px var(--mono); letter-spacing:.18em; text-transform:uppercase; color:var(--muted)}
    .dhead .hint{font:italic 11px var(--serif); color:var(--muted)}
    .tabs{display:flex; flex-wrap:wrap; gap:4px 4px; margin-bottom:-1px; position:relative; z-index:1}
    .tab{all:unset; box-sizing:border-box; cursor:pointer; display:inline-flex; align-items:baseline; gap:6px;
      font:600 11.5px/1.3 var(--mono); color:var(--muted); padding:5px 9px 6px; border:1px solid var(--rule);
      border-bottom-color:transparent; border-radius:4px 4px 0 0; background:var(--chip); max-width:100%;
      transition:color .12s, background .12s}
    .tab small{font:400 10.5px var(--mono); opacity:.7}
    .tab:hover{color:var(--ink)}
    .tab.on{background:var(--well); color:var(--well-ink); border-color:var(--well)}
    .tab.on::before{content:""; width:6px; height:6px; border-radius:50%; background:var(--c); align-self:center}
    .tab.folder{border-style:dashed; background:transparent; border-bottom-color:transparent}
    .tab.folder:hover{border-color:var(--c)}
    .well{background:var(--well); color:var(--well-ink); border-radius:0 4px 4px 4px; overflow:hidden}
    .wellbar{display:flex; justify-content:space-between; gap:10px; align-items:center;
      padding:6px 10px 5px; border-bottom:1px solid var(--well-rule); font:11px var(--mono); color:var(--well-dim)}
    .wellbar a{color:var(--well-ink); overflow-wrap:anywhere} .wellbar a:hover{color:#fff; text-decoration:underline}
    .wellbar .go{flex:none; color:var(--well-dim)} .wellbar a:hover + .go, .wellbar .go:hover{color:var(--c)}
    .pv{animation:fade .14s ease both}
    @keyframes fade{from{opacity:0} to{opacity:1}}
    .pv a.pvlink{display:block}
    .pvcode{max-height:300px; overflow:auto; padding:6px 0 8px; font:11.5px/1.6 var(--mono)}
    .row{display:flex; white-space:pre; padding-right:12px; border-left:2px solid transparent}
    .pv a.rowlink{display:flex; font:inherit; color:inherit}
    .pv a.rowlink:hover{background:rgba(255,255,255,.05)}
    .pv a.rowlink.open{background:rgba(255,255,255,.07); border-left-color:var(--c)}
    .row.def{background:color-mix(in srgb, var(--c) 18%, transparent); border-left-color:var(--c)}
    .ln{flex:none; width:42px; text-align:right; padding-right:12px; color:var(--well-dim); user-select:none}
    .code{flex:1; color:var(--well-ink)}
    .code .c{color:#8f8877; font-style:italic}
    .code .s{color:#b9d48c}
    .code .k{color:#ff9a76}
    .code .t{color:#cfa8ff}
    .sep{border-top:1px dashed var(--well-rule); margin:6px 0}
    .more .code{color:var(--well-dim)}
    .odetail{margin:2px 10px 8px 26px; border-left:2px solid var(--c); background:rgba(255,255,255,.035); border-radius:0 3px 3px 0; padding:4px 0}
    .odetail .row{border-left:0} .odetail .ln{width:34px}
    .odetail .row.def{background:color-mix(in srgb, var(--c) 16%, transparent)}
    .pvcode::-webkit-scrollbar{width:8px; height:8px} .pvcode::-webkit-scrollbar-thumb{background:#3a362f; border-radius:8px}

    /* loading skeleton */
    .skel{padding:10px 12px; display:grid; gap:7px}
    .skel i{display:block; height:8px; border-radius:4px;
      background:linear-gradient(90deg, rgba(255,255,255,.06), rgba(255,255,255,.16), rgba(255,255,255,.06));
      background-size:200% 100%; animation:shimmer 1.1s linear infinite}
    .skel i:nth-child(1){width:46%} .skel i:nth-child(2){width:78%} .skel i:nth-child(3){width:62%}
    @keyframes shimmer{from{background-position:200% 0} to{background-position:-200% 0}}

    /* footer */
    .ft{margin-top:9px; display:flex; gap:12px; font:10.5px var(--sans); color:var(--muted)}
    kbd{font:600 9.5px var(--mono); padding:1px 5px; border:1px solid var(--rule); border-bottom-width:2px; border-radius:3px; background:var(--chip); color:var(--ink)}
    .ft .brand{margin-left:auto; font:italic 11px var(--serif)}

    @media (prefers-reduced-motion: reduce){ .tip.show,.spine,.pv{animation:none} .skel i{animation:none} }
  </style>
  <div class="tip" role="tooltip"></div>`;
  const tip = shadow.querySelector('.tip');

  function hlGo(line) {
    const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`)|(\{\{[\s\S]*?\}\})|\b(func|type|struct|interface|return|if|else|for|range|var|const|package|import|map|nil|true|false|defer|go|chan|select|case|switch|default|break|continue)\b/g;
    let out = '', last = 0, m;
    while ((m = re.exec(line))) {
      out += esc(line.slice(last, m.index));
      const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 't' : 'k';
      out += `<span class="${cls}">${esc(m[0])}</span>`;
      last = re.lastIndex;
    }
    return out + esc(line.slice(last));
  }
  function renderPreview(pv, url) {
    const minIndent = Math.min(...pv.lines.filter(l => l.trim()).map(l => l.match(/^[\t ]*/)[0].replace(/\t/g, '    ').length));
    const rows = pv.lines.map((l, i) => {
      const extra = pv.extra && i >= pv.extra.at;
      const n = pv.nums ? pv.nums[i] : extra ? pv.extra.start + (i - pv.extra.at) : pv.start + i;
      const blank = pv.extra && i === pv.extra.at - 1 && !l;
      const txt = l.replace(/\t/g, '    ').slice(minIndent);
      if (blank) return '<div class="sep"></div>';
      const inner = `<span class="ln">${n}</span><span class="code">${hlGo(txt) || ' '}</span>`;
      // outlines: every row links to its own line
      if (pv.nums) return `<a class="row rowlink" data-n="${n}" href="${esc(url.replace(/#.*$/, '') + '#L' + n)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
      return `<div class="row${n === pv.defLine && !extra ? ' def' : ''}">${inner}</div>`;
    }).join('');
    const more = pv.truncated ? '<div class="row more"><span class="ln"></span><span class="code">…</span></div>' : '';
    if (pv.nums) return `<div class="pvcode">${rows}${more}</div>`;
    return `<a class="pvlink" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><div class="pvcode">${rows}${more}</div></a>`;
  }

  // Rows for an opened definition inside an outline
  function detailHtml(pv) {
    const ind = Math.min(...pv.lines.filter(l => l.trim()).map(l => l.match(/^[\t ]*/)[0].replace(/\t/g, '    ').length));
    return pv.lines.map((l, i) => {
      const n = pv.start + i;
      return `<div class="row${n === pv.defLine ? ' def' : ''}"><span class="ln">${n}</span><span class="code">${hlGo(l.replace(/\t/g, '    ').slice(ind)) || ' '}</span></div>`;
    }).join('') + (pv.truncated ? '<div class="row more"><span class="ln"></span><span class="code">…</span></div>' : '');
  }
  // Outline rows: hovering one opens its doc comment + definition below it
  function wireOutline(pvBox, pv) {
    const scroller = pvBox.querySelector('.pvcode');
    if (!scroller || !pv || !pv.nums) return;
    let timer = null;
    const open = row => {
      if (row.nextElementSibling && row.nextElementSibling.classList.contains('odetail')) return;
      const before = row.getBoundingClientRect().top;
      scroller.querySelectorAll('.odetail').forEach(d => d.remove());
      scroller.querySelectorAll('a.rowlink.open').forEach(a => a.classList.remove('open'));
      const d = makePreview(pv.text, +row.dataset.n, { maxDoc: 30, max: 40 });
      if (d) {
        const div = document.createElement('div');
        div.className = 'odetail';
        div.innerHTML = detailHtml(d);
        row.after(div);
        row.classList.add('open');
      }
      // keep the hovered row where it was, so the mouse stays on it
      scroller.scrollTop += row.getBoundingClientRect().top - before;
    };
    scroller.querySelectorAll('a.rowlink').forEach(row => {
      row.addEventListener('mousemove', e => {
        if (!e.movementX && !e.movementY) return;   // ignore moves caused by layout shifts
        clearTimeout(timer);
        timer = setTimeout(() => open(row), 120);
      });
    });
    scroller.addEventListener('mouseleave', () => clearTimeout(timer));
  }

  const SPINE = { gen: 'generated', rt: 'runtime', sdk: 'aws sdk', k8s: 'kubernetes', cfg: 'config' };
  function pageIsDark() {
    const m = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);
    if (!m) return false;
    const [r, g, b] = m.map(Number);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 110;
  }
  const baseName = p => p.replace(/\/+$/, '').split('/').pop();

  function showTip(info, w) {
    const c = CATS[info.cat];
    tip.style.setProperty('--c', c.color);
    tip.dataset.theme = pageIsDark() ? 'dark' : 'light';
    const crumbs = (w.chain || []).length
      ? `<div class="crumbs">${w.chain.map(esc).join('<i>›</i>')}<i>›</i><b>${esc(info.word)}</b></div>` : '';
    tip.innerHTML =
      `<div class="spine"><span>${esc(SPINE[info.cat])}</span></div>` +
      `<div class="main">` +
        crumbs +
        `<h1 class="w">${esc(info.word)}</h1>` +
        `<div class="kind">${esc(c.label)}</div>` +
        `<div class="body">${info.html}</div>` +
        (info.links.length ? `<div class="ext">${info.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`).join('')}</div>` : '') +
        `<section class="defs"><div class="dhead"><span class="t">Defined in</span></div>` +
          `<div class="well"><div class="skel"><i></i><i></i><i></i></div></div></section>` +
        `<div class="ft"><span><kbd>esc</kbd> close</span><span><kbd>click</kbd> code opens GitHub</span><span class="brand">ACK Hover Glossary</span></div>` +
      `</div>`;
    tip.classList.add('show');
    placeTip(w);
    const token = current;
    findDefs(info.word, w).then(defs => {
      if (current !== token) return;               // the mouse has moved on
      const box = tip.querySelector('.defs');
      if (!box) return;
      if (!defs.length) { box.remove(); placeTip(w); return; }
      const nPv = defs.filter(d => d[2]).length;
      box.innerHTML =
        `<div class="dhead"><span class="t">Defined in</span>${nPv > 1 ? '<span class="hint">rest on a tab to switch</span>' : ''}</div>` +
        `<div class="tabs">` + defs.map(([t, u, pv], i) => {
          const isFolder = /\/tree\//.test(u);
          const name = baseName(decodeURIComponent(u.replace(/#.*$/, '')));
          const ln = (u.match(/#L(\d+)/) || [])[1];
          if (isFolder || !pv) return `<a class="tab folder" href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="${esc(t)}${pv ? '' : ' (no preview)'}">${esc(name)}${isFolder ? '/' : ''} <small>↗</small></a>`;
          return `<button type="button" class="tab" data-i="${i}" title="${esc(t)}">${esc(name)}${ln ? `<small>:${ln}</small>` : ''}</button>`;
        }).join('') + `</div>` +
        `<div class="well"><div class="wellbar"></div><div class="pv"></div></div>`;
      const pvBox = box.querySelector('.pv');
      const bar = box.querySelector('.wellbar');
      const well = box.querySelector('.well');
      const showPv = i => {
        const d = defs[i];
        box.querySelectorAll('button.tab').forEach(el => el.classList.toggle('on', +el.dataset.i === i));
        if (!d || !d[2]) { well.style.display = 'none'; placeTip(w); return; }
        well.style.display = '';
        bar.innerHTML = `<a href="${esc(d[1])}" target="_blank" rel="noopener noreferrer">${esc(d[0])}</a><span class="go">↗</span>`;
        pvBox.style.animation = 'none'; void pvBox.offsetWidth; pvBox.style.animation = '';
        pvBox.innerHTML = renderPreview(d[2], d[1]);
        wireOutline(pvBox, d[2]);
        placeTip(w);
      };
      // Switch tabs after resting on one for a moment, so passing over them on
      // the way down to the code doesn't change it. Click = instant.
      let tabTimer = null;
      box.querySelectorAll('button.tab').forEach(b => {
        b.addEventListener('mouseenter', () => { clearTimeout(tabTimer); tabTimer = setTimeout(() => showPv(+b.dataset.i), 450); });
        b.addEventListener('mouseleave', () => clearTimeout(tabTimer));
        b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); clearTimeout(tabTimer); showPv(+b.dataset.i); });
      });
      const first = defs.findIndex(d => d[2]);
      if (first >= 0) showPv(first); else { well.remove(); placeTip(w); }
    });
  }
  function placeTip(w) {
    // While the mouse is inside the panel, never move it: if it moved (e.g. it
    // shrank while pinned above the word) the mouse could end up outside and it
    // would close. Just let it scroll if it gets too tall.
    if (overTip && tip.style.top) {
      tip.style.maxHeight = Math.max(160, innerHeight - parseFloat(tip.style.top) - 8) + 'px';
      return;
    }
    tip.style.maxHeight = '';
    const r = w.range.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = Math.min(Math.max(8, r.left), innerWidth - tw - 8);
    let top = r.bottom + 6;
    if (top + th > innerHeight - 8) top = Math.max(8, r.top - th - 6);
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    tip.style.maxHeight = (innerHeight - top - 8) + 'px';
  }
  function hideTip() {
    tip.classList.remove('show');
    setHover(null);
    current = null;
  }

  /* ------------------------------------------------------------------ *
   *  Highlights (CSS Custom Highlight API: no DOM changes)
   * ------------------------------------------------------------------ */
  const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
  const css = `
    ${Object.entries(CATS).map(([k, c]) => `::highlight(ack-hover-${k}){background-color:${c.color}33;}`).join('\n')}
    ${Object.entries(CATS).map(([k, c]) => `::highlight(ack-${k}){text-decoration:underline dotted ${c.color};text-decoration-thickness:1.5px;text-underline-offset:3px;}`).join('\n')}
  `;
  if (typeof GM_addStyle === 'function') GM_addStyle(css);
  else { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }

  function setHover(range, cat) {
    if (!HL) return;
    for (const k of Object.keys(CATS)) CSS.highlights.delete('ack-hover-' + k);
    if (range) CSS.highlights.set('ack-hover-' + (cat || 'gen'), new Highlight(range));
  }

  // Underline every known name in code on the page
  const SCAN_WORDS = Object.entries(D)
    .filter(([k, v]) => !k.startsWith('cfg:') && !(v[2] && (v[2].noScan || v[2].when)))
    .map(([k]) => k);
  const SCAN_RE = new RegExp(
    '\\b(?:' + SCAN_WORDS.sort((a, b) => b.length - a.length).join('|') +
    '|f\\d+(?:f\\d+|elem|iter)+|sdk_(?:create|read_one|read_many|update|delete|get_attributes)_(?:pre|post)_(?:build_request|request|set_output)' +
    '|[a-z0-9]+apitypes|resolveReferenceFor\\w+|getReferencedResourceState_\\w+|' + Object.keys(HOOKS).join('|') + ')\\b', 'g');
  // generator.yaml keys (GitHub puts the ":" in a separate span, so match the bare word)
  const CFG_RE = new RegExp('(?:^|[^A-Za-z0-9_])(' + Object.keys(CFG).join('|') + ')(?![A-Za-z0-9_])', 'g');

  function catForScan(word) {
    if (HOOKS[word] || /^sdk_/.test(word)) return 'cfg';
    if (/^f\d+/.test(word) || /apitypes$/.test(word) || /^resolveReferenceFor|^getReferencedResourceState_/.test(word)) return 'gen';
    return (D[word] || ['gen'])[0];
  }

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => { scanTimer = null; scan(); }, 400);
  }
  function scan() {
    if (!HL) return;
    for (const k of Object.keys(CATS)) CSS.highlights.delete('ack-' + k);
    if (!settings.underlineAll || !isEnabledHere()) return;
    const groups = Object.fromEntries(Object.keys(CATS).map(k => [k, []]));
    const isCfgFile = /generator\.yaml/.test(filePath());
    const roots = document.querySelectorAll('.react-code-lines, .blob-wrapper, .js-file-content, [data-hpc] table, .diff-table, [class*="diff-text"], [data-testid*="diff"] table, .markdown-body pre, .markdown-body code, table.highlight');
    const seen = new Set();
    let count = 0;
    for (const root of roots) {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n && count < 20000; n = tw.nextNode()) {
        if (seen.has(n) || !n.data.trim()) continue;
        seen.add(n);
        const pe = n.parentElement;
        if (!pe || pe.closest('textarea, script, style, #ack-glossary-host')) continue;
        SCAN_RE.lastIndex = 0;
        let m;
        while ((m = SCAN_RE.exec(n.data))) {
          const r = new Range(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          groups[catForScan(m[0])].push(r); count++;
        }
        if (isCfgFile) {
          CFG_RE.lastIndex = 0;
          while ((m = CFG_RE.exec(n.data))) {
            const st = m.index + m[0].length - m[1].length;
            const r = new Range(); r.setStart(n, st); r.setEnd(n, st + m[1].length);
            groups.cfg.push(r); count++;
          }
        }
      }
    }
    for (const [k, rs] of Object.entries(groups)) if (rs.length) CSS.highlights.set('ack-' + k, new Highlight(...rs));
  }

  /* ------------------------------------------------------------------ *
   *  Events
   * ------------------------------------------------------------------ */
  let current = null;       // { word, node, s } currently shown
  let hoverTimer = null, hideTimer = null, lastXY = null;
  let overTip = false;

  tip.addEventListener('mouseenter', () => { overTip = true; clearTimeout(hideTimer); });
  tip.addEventListener('mouseleave', () => { overTip = false; hideTimer = setTimeout(hideTip, 250); });

  function onMove(ev) {
    if (!isEnabledHere()) return;
    if (ev.target === host || overTip) return;
    lastXY = [ev.clientX, ev.clientY];
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(check, 120);
  }
  function check() {
    if (!lastXY) return;
    const w = wordAt(lastXY[0], lastXY[1]);
    const ctx = w && { ...w, path: filePath(), fileHint: '' };
    const info = w && (w.inCode || /generator\.yaml/.test(filePath())) ? lookup(w.word, ctx) : null;
    if (!info) {
      if (current && !overTip) { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (!overTip) hideTip(); }, 250); }
      return;
    }
    clearTimeout(hideTimer);
    if (current && current.node === w.node && current.s === w.s) return;
    current = { node: w.node, s: w.s };
    setHover(w.range, info.cat);
    showTip(info, w);
  }

  document.addEventListener('mousemove', onMove, { passive: true });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') hideTip(); });
  addEventListener('scroll', () => { if (current && !overTip) hideTip(); }, { passive: true, capture: true });

  // GitHub is a single-page app: rescan when content changes or the URL changes
  new MutationObserver(muts => {
    if (muts.every(m => host.contains(m.target) || m.target === host)) return;
    scheduleScan();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener('turbo:load', scheduleScan);
  addEventListener('popstate', scheduleScan);

  /* ------------------------------------------------------------------ *
   *  Menu commands
   * ------------------------------------------------------------------ */
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Toggle: underline all known names', () => {
      settings.underlineAll = !settings.underlineAll; gmSet('underlineAll', settings.underlineAll); scan();
    });
    GM_registerMenuCommand('Toggle: run on this repo', () => {
      const r = repoInfo(); if (!r) return;
      const on = isEnabledHere();
      settings.extraRepos = settings.extraRepos.filter(x => x !== r.full);
      settings.disabledRepos = settings.disabledRepos.filter(x => x !== r.full);
      (on ? settings.disabledRepos : settings.extraRepos).push(r.full);
      gmSet('extraRepos', settings.extraRepos); gmSet('disabledRepos', settings.disabledRepos);
      hideTip(); scan();
      alert(`ACK Hover Glossary is now ${on ? 'OFF' : 'ON'} for ${r.full}`);
    });
  }

  document.documentElement.appendChild(host);
  scan();

})();
