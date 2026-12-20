// ==UserScript==
// @name         ccf-立繪快捷輸入
// @namespace    http://tampermonkey.net/
// @version      1.1.6
// @description  在對話框輸入@時，顯示立繪快速預覽
// @author       shrimp
// @match        https://ccfolia.com/rooms/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=ccfolia.com
// @updateURL    https://raw.githubusercontent.com/shrimpstack/tampermonkey/main/ccf-fastTachie.user.js
// @downloadURL  https://raw.githubusercontent.com/shrimpstack/tampermonkey/main/ccf-fastTachie.user.js
// @grant        none
// ==/UserScript==

(function() {
  /* ================================ */
  /*  輸入區固定位置                  */
  /* ================================ */
  let bottom_input = null;
  let commands = null;
  async function init_get_main_el() {
    bottom_input = document.getElementById("downshift-:rs:-input") || document.querySelector(`[placeholder="輸入訊息"]`);
    if(bottom_input) {
      let bottom_input_holder = bottom_input.parentElement;
      commands = [...bottom_input_holder.parentElement.children].find(
        el => el !== bottom_input_holder && el.classList.contains("MuiPaper-root")
      );
    }
    else {
      return new Promise(resolve => {
        setTimeout(async () => {
          await init_get_main_el();
          resolve();
        }, 100);
      });
    }
  }

  /* ================================ */
  /*  輸入區事件設定                  */
  /* ================================ */
  function set_bottom_input_event() {
    bottom_input.addEventListener("keydown", (event) => {
      bottom_input.keydown_event = event;
      if(tachie_menu.classList.contains("open")) {
        if(event.key == "ArrowUp") {
          tachie_menu.namelist.index--;
          event.preventDefault();
        }
        else if(event.key == "ArrowDown") {
          tachie_menu.namelist.index++;
          event.preventDefault();
        }
        else if(event.key == "Tab") {
          selected_tachie();
          event.preventDefault();
        }
      }
    });
    bottom_input.addEventListener("keyup", (event) => {
      if(bottom_input.keydown_event?.defaultPrevented) return;
      if (event.key != "Escape" && check_bottom_input_status()) {
        open_tachie_menu();
      }
      else {
        close_tachie_menu();
      }
    });
    bottom_input.addEventListener("focus", () => {
      if(check_bottom_input_status()) open_tachie_menu();
    });
    bottom_input.addEventListener("click", () => {
      setTimeout(() => {
        if(check_bottom_input_status()) open_tachie_menu();
        else close_tachie_menu();
      }, 0);
    });
    bottom_input.addEventListener("focusout", (event) => {
      if(event.relatedTarget?.parentElement == tachie_menu.namelist) return;
      close_tachie_menu();
    });
  }
  function check_bottom_input_status() {
    let pos = bottom_input.selectionStart;
    let value = bottom_input.value;
    if (
      pos === value.length &&
      bottom_input.selectionStart === bottom_input.selectionEnd &&
      value.endsWith("@") &&
      value !== "@"
    ) return true;
    else return false;
  }

  /* ================================ */
  /*  立繪快捷視窗生成                */
  /* ================================ */
  /* -------- 視窗本體 -------- */
  const tachie_menu = document.createElement("div");
  function init_tachie_menu() {
    tachie_menu.innerHTML = "";
    tachie_menu.id = "tachie_menu";
    bottom_input.parentElement.before(tachie_menu);
    init_css();
    tachie_menu.preview = document.createElement("img");
    tachie_menu.preview.id = "tachie_preview";
    tachie_menu.namelist = document.createElement("div");
    tachie_menu.namelist.id = "tachie_namelist";
    tachie_menu.append(tachie_menu.css, tachie_menu.preview, tachie_menu.namelist);
    init_namelist_attr();
  }
  /* -------- 視窗 css -------- */
  function init_css() {
    tachie_menu.css = document.createElement("style");
    tachie_menu.css.innerHTML = `
      #tachie_menu {
        background: #272727;
        position: absolute;
        bottom: 100%;
        right: 0;
        width: calc(100% - 16px);
        height: 300px;
        margin: 0 8px 12px;
        box-shadow: 2px 4px 4px 4px #0006;
        border-radius: 4px;
        display: grid;
        grid-template-columns: 2fr 1fr;
      }
      #tachie_menu:not(.open) {
        display: none;
      }
      #tachie_preview {
        min-width: 0;
        min-height: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        padding: 4px;
        box-sizing: border-box;
      }
      #tachie_namelist {
        display: flex;
        flex-direction: column;
        overflow: hidden auto;
        box-shadow: -5px 0 0px -4px #fff2;
        padding: 4px;
        gap: 4px;
      }
      #tachie_namelist:not(:has(.face_row)) {
        text-align: center;
        color: #fff5;
      }
      #tachie_namelist .face_row {
        padding: 4px 8px;
        border-radius: 4px;
        cursor: pointer;
      }
      #tachie_namelist .face_row.active {
        background: #fff2;
      }
    `;
  }
  /* -------- namelist 自帶屬性 -------- */
  function init_namelist_attr() {
    Object.defineProperty(tachie_menu.namelist, "rows", {
      get: () => {
        return [...tachie_menu.namelist.getElementsByClassName("face_row")];
      },
    });
    Object.defineProperty(tachie_menu.namelist, "index", {
      get: () => {
        let active_row = tachie_menu.namelist.active_row;
        if(!active_row) return -1;
        else return tachie_menu.namelist.rows.indexOf(active_row);
      },
      set: (val) => {
        let count = tachie_menu.namelist.childElementCount;
        if(!count) {
          update_tachie_preview();
          return -1;
        }
        if(!isFinite(+val)) val = 0;
        val = ((+val % count) + count) % count;
        tachie_menu.namelist.active_row?.classList.remove("active");
        let target_row = tachie_menu.namelist.rows[val];
        target_row?.classList.add("active");
        update_tachie_preview();
        return val;
      },
    });
    Object.defineProperty(tachie_menu.namelist, "active_row", {
      get: () => {
        let active_row = tachie_menu.namelist.getElementsByClassName("active")[0];
        return active_row || null;
      },
      set: (target_row) => {
        if(target_row?.parentElement != tachie_menu.namelist) return;
        tachie_menu.namelist.active_row?.classList.remove("active");
        target_row?.classList.add("active");
        update_tachie_preview();
      },
    });
  }

  /* ================================ */
  /*  快捷視窗的開啟和關閉            */
  /* ================================ */
  /* -------- 打開立繪快捷 -------- */
  function open_tachie_menu() {
    if(commands?.matches(`[data-hidden="false"]`) || tachie_menu.classList.contains("open")) return;
    tachie_menu.classList.add("open");
    update_tachie_namelist();
  }
  /* -------- 關閉立繪快捷 -------- */
  function close_tachie_menu() {
    tachie_menu.classList.remove("open");
  }

  /* ================================ */
  /*  選定                            */
  /* ================================ */
  function selected_tachie() {
    let target_row = tachie_menu.namelist.active_row;
    if(target_row) {
      bottom_input.focus();
      setTimeout(() => {
        let label = target_row.innerText.replace(/^\@/, "");
        set_bottom_input(bottom_input.value + label);
      }, 0);
    }
    close_tachie_menu();
  }
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
  function set_bottom_input(value) {
    setter.call(bottom_input, value);
    bottom_input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }

  /* ================================ */
  /*  更新                            */
  /* ================================ */
  /* -------- 更新列表內選項 -------- */
  function update_tachie_namelist() {
    tachie_menu.namelist.innerHTML = "";
    let cur_chat = get_cur_character();
    if(!cur_chat) tachie_menu.namelist.innerText = "目前無角色";
    else if(cur_chat.faces.length == 0) tachie_menu.namelist.innerText = "此角色沒有\n可切換的立繪";
    else {
      cur_chat.faces.forEach(face => {
        let face_row = document.createElement("div");
        face_row.classList.add("face_row");
        face_row.innerText = face.label;
        face_row.iconUrl = face.iconUrl;
        face_row.setAttribute("tabindex", "0");
        face_row.addEventListener("mouseenter", () => {
          tachie_menu.namelist.active_row = face_row;
        });
        face_row.addEventListener("click", selected_tachie);
        tachie_menu.namelist.append(face_row);
      });
    }
    tachie_menu.namelist.index = 0;
  }
  /* -------- 更新預覽 -------- */
  function update_tachie_preview() {
    let target_row = tachie_menu.namelist.active_row;
    if(!target_row) tachie_menu.preview.src = "https://images.plurk.com/4aoaopDCshWDk2TgMkjNnu.png";
    else tachie_menu.preview.src = target_row.iconUrl;
  }

  /* ================================ */
  /*  取得資料                        */
  /* ================================ */
  let store = null;
  function init_get_store() {
    let el = document.querySelector("#root")?.children[0];
    if(!el) {
      return new Promise(resolve => {
        setTimeout(async () => {
          await init_get_store();
          resolve();
        }, 100);
      });
    }
    let key = Object.keys(el).find(k => k.startsWith("__reactFiber$"));
    let fiber = el[key];
    while (fiber) {
      let this_store = fiber.memoizedProps?.store;
      if (this_store?.getState) {
        store = this_store;
        return;
      }
      fiber = fiber.return;
    }
    throw new Error("找不到 Redux Store");
  }
  function get_cur_character() {
    try {
      let state = store?.getState();
      let cur_chat_id = state?.app?.state?.roomChatId;
      let cur_chat = state?.entities?.roomCharacters?.entities?.[cur_chat_id];
      if(!cur_chat_id || !cur_chat) return null;
      return cur_chat;
    }
    catch (err) {
      alert(err.message);
    }
  }

  /* ================================ */
  /*  實行視窗生成                    */
  /* ================================ */
  if(!document.getElementById("tachie_menu")) init();
  async function init() {
    await init_get_main_el();
    await init_get_store();
    set_bottom_input_event();
    init_tachie_menu();
  }
})();