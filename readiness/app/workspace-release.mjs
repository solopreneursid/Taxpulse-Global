// Turned on only by the isolated public workspace build.
export const isPublicWorkspace = false;
export const workspaceStage = label => isPublicWorkspace&&label==='Private preview'?'Public beta':label;

export function installReleaseGuard(page,enabled=isPublicWorkspace){
  if(!enabled)return;
  const panel=page.getElementById('release-guidance'),consent=page.getElementById('allow-redacted-file'),status=page.getElementById('release-file-status');
  if(!panel||!consent||!status)throw Error('The public file guidance is missing.');
  panel.hidden=false;
  consent.addEventListener('change',()=>{status.textContent=consent.checked?'You can choose redacted or fictional files.':'';});
  const disclosure=page.getElementById('file-safety');
  const isFile=target=>target?.matches?.('input[type="file"]');
  const labelContainsFile=target=>target?.closest?.('label')?.control?.matches?.('input[type="file"]');
  const gate=(event)=>{
    if(consent.checked||(!isFile(event.target)&&!labelContainsFile(event.target)))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(isFile(event.target)&&event.type==='change')event.target.value='';
    status.textContent='Confirm you’ll use redacted or fictional files before choosing a local file.';
    if(disclosure)disclosure.open=true;
    consent.focus();
  };
  page.addEventListener('click',gate,true);
  page.addEventListener('change',gate,true);
}
