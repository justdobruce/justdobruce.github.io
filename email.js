(() => {
  const translations={
    en:{title:'Send Bruce an email',copy:'Copy email address',copied:'Email address copied.',manual:'Select and copy the address above.',help:'Copy the address, then choose your email service. Paste it into the To field if needed.',app:'Default email app',close:'Close'},
    ko:{title:'브루스에게 이메일 보내기',copy:'이메일 주소 복사',copied:'이메일 주소를 복사했습니다.',manual:'위 주소를 선택해 직접 복사해 주세요.',help:'주소를 복사한 뒤 메일 서비스를 선택하세요. 필요하면 받는 사람 칸에 붙여넣어 주세요.',app:'기본 메일 앱',close:'닫기'},
    ja:{title:'ブルースにメールを送る',copy:'メールアドレスをコピー',copied:'メールアドレスをコピーしました。',manual:'上のアドレスを選択してコピーしてください。',help:'アドレスをコピーして、メールサービスを選んでください。必要に応じて宛先欄に貼り付けてください。',app:'標準メールアプリ',close:'閉じる'},
    'zh-Hans':{title:'给 Bruce 发送电子邮件',copy:'复制邮箱地址',copied:'邮箱地址已复制。',manual:'请选中并复制上方的邮箱地址。',help:'复制邮箱地址，然后选择邮件服务。如有需要，请将地址粘贴到收件人栏。',app:'默认邮件应用',close:'关闭',address:'邮箱地址'}
  };
  document.addEventListener('click',event=>{
    const link=event.target.closest('.social-links a[href^="mailto:"]');
    if(!link)return;
    event.preventDefault();
    const l=translations[document.documentElement.lang]||translations.en;
    const address=link.getAttribute('href').slice(7).split('?')[0];
    const dialog=document.createElement('dialog');dialog.className='email-dialog';dialog.setAttribute('aria-labelledby','email-dialog-title');
    dialog.innerHTML=`<h2 id="email-dialog-title"></h2><p class="email-help"></p><div class="email-address-row"><input readonly aria-label="Email"><button type="button" class="copy-email"></button></div><p class="copy-status" role="status"></p><div class="email-services"><a class="gmail" target="_blank" rel="noopener noreferrer">Gmail</a><a href="https://mail.naver.com/" target="_blank" rel="noopener noreferrer">Naver Mail</a><a href="https://outlook.live.com/mail/" target="_blank" rel="noopener noreferrer">Outlook</a><a href="https://mail.daum.net/" target="_blank" rel="noopener noreferrer">Daum Mail</a><a class="default-email"></a></div><button type="button" class="close-email"></button>`;
    dialog.querySelector('h2').textContent=l.title;dialog.querySelector('.email-help').textContent=l.help;
    const input=dialog.querySelector('input');input.value=address;if(l.address)input.setAttribute('aria-label',l.address);
    const copy=dialog.querySelector('.copy-email');copy.textContent=l.copy;
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(address);dialog.querySelector('.copy-status').textContent=l.copied;}catch{input.focus();input.select();dialog.querySelector('.copy-status').textContent=l.manual;}};
    dialog.querySelector('.gmail').href=`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(address)}`;
    const app=dialog.querySelector('.default-email');app.href=link.href;app.textContent=l.app;
    const close=dialog.querySelector('.close-email');close.textContent=l.close;close.onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{dialog.remove();link.focus();},{once:true});
    document.body.append(dialog);dialog.showModal();
  });
})();
