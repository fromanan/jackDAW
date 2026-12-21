import {createElement} from "@opendaw/lib-jsx"
import {IconSymbol} from "@opendaw/studio-enums"

export const IconLibrary = () => (
    <symbol width="0" height="0" display="none">
        <defs>
            <symbol id={IconSymbol.toName(IconSymbol.Rectangle)} fill="currentColor" stroke="none"
                    viewBox="0 0 20 20">
                <rect width={20} height={20}/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Ring)} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle cx={9.5} cy={12} r={6} stroke-width={2}/>
                <circle cx={14.5} cy={12} r={6} stroke-width={2}/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Noise)} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-width={2} stroke-linejoin="round"
                      d="M2 13 L5 7 L8 17 L11 5 L14 19 L17 9 L20 15 L22 11"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Vaporisateur)} fill="none" stroke="currentColor"
                    viewBox="1 1 22 22">
                <path stroke-width={2} stroke-linecap="round" stroke-linejoin="round" d="M3 12h5v8h4V4h4v8h5"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Neon)} fill="currentColor" stroke="none" viewBox="2 2 20 20">
                <path fill-rule="evenodd" clip-rule="evenodd"
                      d="M12 21c4.97 0 9-4.027 9-8.994C21.013 7.026 16.97 3 12 3s-9 4.027-9 8.994S7.03 21 12 21M8.517 8.17l3.369 3.366V8.348c0-.026 0-.064.012-.089a.3.3 0 0 1 .051-.076c.026-.026.051-.038.076-.051s.064-.013.09-.013h3.813c.025 0 .063.013.089.013c.025.013.05.025.076.05s.038.052.051.077a.2.2 0 0 1 .013.089v7.571c0 .038 0 .063-.013.089a.3.3 0 0 1-.05.076a.3.3 0 0 1-.077.05c-.025.014-.064.014-.09.014c-.037 0-.063 0-.1-.013c-.026-.013-.064-.026-.077-.051l-3.369-3.366v3.2c0 .026 0 .064-.012.09a.3.3 0 0 1-.051.076a.3.3 0 0 1-.076.05c-.026.014-.064.014-.09.014H8.34c-.025 0-.064-.013-.089-.013a.3.3 0 0 1-.076-.051a.3.3 0 0 1-.051-.076c-.013-.026-.013-.064-.013-.09v-3.785c0-.025 0-.038.013-.063V8.348a.3.3 0 0 1 .038-.14a.2.2 0 0 1 .114-.089c.039-.012.09-.025.14-.012a.4.4 0 0 1 .102.063"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Tubular)} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 4h16M7 4v16M12 4v12M17 4v16"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Surgeon)} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 20l5-5M9 15l9.5-9.5a2 2 0 0 1 2.8 2.8L12 18z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Algorithm)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M6 21.5C4.067 21.5 2.5 19.933 2.5 18C2.5 16.067 4.067 14.5 6 14.5C7.5852 14.5 8.92427 15.5539 9.35481 16.9992L15 16.9994V15L17 14.9994V9.24339L14.757 6.99938H9V9.00003H3V3.00003H9V4.99939H14.757L18 1.75739L22.2426 6.00003L19 9.24139V14.9994L21 15V21H15V18.9994L9.35499 19.0003C8.92464 20.4459 7.58543 21.5 6 21.5ZM6 16.5C5.17157 16.5 4.5 17.1716 4.5 18C4.5 18.8285 5.17157 19.5 6 19.5C6.82843 19.5 7.5 18.8285 7.5 18C7.5 17.1716 6.82843 16.5 6 16.5ZM19 17H17V19H19V17ZM18 4.58581L16.5858 6.00003L18 7.41424L19.4142 6.00003L18 4.58581ZM7 5.00003H5V7.00003H7V5.00003Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Checkbox)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M9 16.17 5.53 12.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.18 4.18c.39.39 1.02.39 1.41 0L20.29 7.71c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Panel)} fill="currentColor" stroke="none" viewBox="0 0 24 24">
                <rect x={1} y={1} width={7} height={22} rx={2} ry={2}/>
                <rect x={10} y={1} width={13} height={12} rx={2} ry={2}/>
                <rect x={10} y={15} width={13} height={8} rx={2} ry={2}/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Dropdown)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m8.71 11.71 2.59 2.59c.39.39 1.02.39 1.41 0l2.59-2.59c.63-.63.18-1.71-.71-1.71H9.41c-.89 0-1.33 1.08-.7 1.71"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.GuitarTab)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M22 6H3v12h19M3 12h19M12 6v12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx={7.5} cy={12} r={2.5}/>
                <circle cx={17} cy={6} r={2.5}/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.AudioDevice)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M5 2c0-.55-.45-1-1-1s-1 .45-1 1v4H2c-.55 0-1 .45-1 1v5h6V7c0-.55-.45-1-1-1H5zm4 14c0 1.3.84 2.4 2 2.82V22c0 .55.45 1 1 1s1-.45 1-1v-3.18c1.16-.41 2-1.51 2-2.82v-2H9zm-8 0c0 1.3.84 2.4 2 2.82V22c0 .55.45 1 1 1s1-.45 1-1v-3.18C6.16 18.4 7 17.3 7 16v-2H1zM21 6V2c0-.55-.45-1-1-1s-1 .45-1 1v4h-1c-.55 0-1 .45-1 1v5h6V7c0-.55-.45-1-1-1zm-8-4c0-.55-.45-1-1-1s-1 .45-1 1v4h-1c-.55 0-1 .45-1 1v5h6V7c0-.55-.45-1-1-1h-1zm4 14c0 1.3.84 2.4 2 2.82V22c0 .55.45 1 1 1s1-.45 1-1v-3.18c1.16-.41 2-1.51 2-2.82v-2h-6z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Effects)} fill="currentColor" stroke="none"
                    viewBox="0 -1 24 24">
                <path
                    d="M12 3.09747L7.05025 8.04722C4.31658 10.7809 4.31658 15.213 7.05025 17.9467C9.78392 20.6804 14.2161 20.6804 16.9497 17.9467C19.6834 15.213 19.6834 10.7809 16.9497 8.04722L12 3.09747ZM12 0.269043L18.364 6.633C21.8787 10.1477 21.8787 15.8462 18.364 19.3609C14.8492 22.8756 9.15076 22.8756 5.63604 19.3609C2.12132 15.8462 2.12132 10.1477 5.63604 6.633L12 0.269043ZM7 12.997H17C17 15.7584 14.7614 17.997 12 17.997C9.23858 17.997 7 15.7584 7 12.997Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Flask)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20.54 17.73 15 11V5h1c.55 0 1-.45 1-1s-.45-1-1-1H8c-.55 0-1 .45-1 1s.45 1 1 1h1v6l-5.54 6.73c-.32.39-.46.83-.46 1.27.01 1.03.82 2 2 2h14c1.19 0 2-.97 2-2 0-.44-.14-.88-.46-1.27"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Robot)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v4c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-4c1.66 0 3-1.34 3-3s-1.34-3-3-3M7.5 11.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S9.83 13 9 13s-1.5-.67-1.5-1.5M15 17H9c-.55 0-1-.45-1-1s.45-1 1-1h6c.55 0 1 .45 1 1s-.45 1-1 1m0-4c-.83 0-1.5-.67-1.5-1.5S14.17 10 15 10s1.5.67 1.5 1.5S15.83 13 15 13"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.NotePad)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M14.59 2.59c-.38-.38-.89-.59-1.42-.59H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8.83c0-.53-.21-1.04-.59-1.41zM15 18H9c-.55 0-1-.45-1-1s.45-1 1-1h6c.55 0 1 .45 1 1s-.45 1-1 1m0-4H9c-.55 0-1-.45-1-1s.45-1 1-1h6c.55 0 1 .45 1 1s-.45 1-1 1m-2-6V3.5L18.5 9H14c-.55 0-1-.45-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Pencil)} fill="currentColor" stroke="none" viewBox="0 0 24 24">
                <path
                    d="M12.8995 6.85431L17.1421 11.0969L7.24264 20.9964H3V16.7538L12.8995 6.85431ZM14.3137 5.44009L16.435 3.31877C16.8256 2.92825 17.4587 2.92825 17.8492 3.31877L20.6777 6.1472C21.0682 6.53772 21.0682 7.17089 20.6777 7.56141L18.5563 9.68273L14.3137 5.44009Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.PencilStep)} fill="currentColor" stroke="none" viewBox="0 0 24 24">
                <path
                    d="M12.8995 6.85431L17.1421 11.0969L7.24264 20.9964H3V16.7538L12.8995 6.85431ZM14.3137 5.44009L16.435 3.31877C16.8256 2.92825 17.4587 2.92825 17.8492 3.31877L20.6777 6.1472C21.0682 6.53772 21.0682 7.17089 20.6777 7.56141L18.5563 9.68273L14.3137 5.44009ZM1 10H4V4H10V6H6V12H1Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Waveform)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8 18c.55 0 1-.45 1-1V7c0-.55-.45-1-1-1s-1 .45-1 1v10c0 .55.45 1 1 1m4 4c.55 0 1-.45 1-1V3c0-.55-.45-1-1-1s-1 .45-1 1v18c0 .55.45 1 1 1m-8-8c.55 0 1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1v2c0 .55.45 1 1 1m12 4c.55 0 1-.45 1-1V7c0-.55-.45-1-1-1s-1 .45-1 1v10c0 .55.45 1 1 1m3-7v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Mix)} fill="currentColor" stroke="none" viewBox="0 0 24 24">
                <path
                    d="M19,7a1,1,0,0,0-1,1V19a1,1,0,0,1-1,1H9a1,1,0,0,1-1-1H9a1,1,0,0,0,0-2H8V15H9a1,1,0,0,0,0-2H8V11H9A1,1,0,0,0,9,9H8V8a1,1,0,0,0-.11-.45L6.62,5H13a1,1,0,0,0,0-2H5a1,1,0,0,0-.89,1.45L6,8.24V19a3,3,0,0,0,3,3h8a3,3,0,0,0,3-3V8A1,1,0,0,0,19,7Z"/>
                <path
                    d="M11,15.5a2.5,2.5,0,1,0,4.14-1.87L18,3.26A1,1,0,0,0,16,2.74L13.23,13A2.48,2.48,0,0,0,11,15.5Zm2.5.5a.5.5,0,1,1,.5-.5A.5.5,0,0,1,13.5,16Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Adsr)} fill="none" stroke="currentColor"
                    viewBox="16 32 224 192">
                <path fill="currentColor" fill-rule="evenodd"
                      d="M25 184c-.47 2.68-.227 4.354 1 6s4.563 2.464 8 2c3.437-.464 5.078-.958 6-4c.922-3.042 40.167-102.359 40.167-102.359c1.012-2.563 2.655-2.563 3.676.018l15.08 38.128c1.218 3.077 4.9 5.591 8.21 5.616L188 130s26.23 53.28 27.993 56.358c1.764 3.079 4.94 5.225 7.237 5.24c2.297.016 5.15-2.404 6.552-3.598c1.402-1.194 2.88-3.828 1.661-6.824c-1.218-2.995-29.623-58.905-31.318-61.992C198.43 116.096 196.266 114 192 114s-76.877-.318-76.877-.318c-2.207-.01-4.608-1.691-5.37-3.777c0 0-12.403-33.889-13.717-37.905c-1.314-4.016-6.912-7.827-14.036-7.827S70.086 66.695 68 72c-2.086 5.305-42.53 109.32-43 112"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Dial)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M10.5 2.1a10 10 0 1 0 3 0V11a1.5 1.5 0 0 1-3 0z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Record)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <circle cx={12} cy={12} r={8}/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Play)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8 6.82v10.36c0 .79.87 1.27 1.54.84l8.14-5.18c.62-.39.62-1.29 0-1.69L9.54 5.98C8.87 5.55 8 6.03 8 6.82"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Stop)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8 6h8c1.1 0 2 .9 2 2v8c0 1.1-.9 2-2 2H8c-1.1 0-2-.9-2-2V8c0-1.1.9-2 2-2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Loop)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M7 7h10v1.79c0 .45.54.67.85.35l2.79-2.79c.2-.2.2-.51 0-.71l-2.79-2.79c-.31-.31-.85-.09-.85.36V5H6c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1s1-.45 1-1zm10 10H7v-1.79c0-.45-.54-.67-.85-.35l-2.79 2.79c-.2.2-.2.51 0 .71l2.79 2.79c.31.31.85.09.85-.36V19h11c.55 0 1-.45 1-1v-4c0-.55-.45-1-1-1s-1 .45-1 1z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.LoopEnd)} viewBox="0 0 32 32" fill="currentColor" stroke="black"
                    paintOrder="stroke fill" strokeWidth="0.25">
                <path
                    d="M23.59 19.41L26 22h-5v2h5l-2.41 2.59L25 28l5-5l-5-5zM13 6a9 9 0 0 0-7.48 14l1.66-1.11A7 7 0 1 1 13 22H2v2h11a9 9 0 0 0 0-18"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.LoopStart)} viewBox="0 0 32 32" fill="currentColor" stroke="black"
                    paintOrder="stroke fill" strokeWidth="0.25">
                <path
                    d="M8.41,19.41L6,22L11,22L11,24L6,24L8.41,26.59L7,28L2,23L7,18L8.41,19.41ZM19,6C23.936,6.002 27.997,10.064 27.997,15C27.997,16.78 27.469,18.52 26.48,20L24.82,18.89C25.59,17.739 26,16.385 26,15C26,11.16 22.84,8 19,8C15.16,8 12,11.16 12,15C12,18.84 15.16,22 19,22L30,22L30,24L19,24C14.063,24 10,19.937 10,15C10,10.063 14.063,6 19,6"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Timeline)} viewBox="0 0 24 24" fill="currentColor"
                    stroke="none">
                <path
                    d="M23 5v14a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4Zm-13 6.5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1ZM8 17a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-1Zm7-11a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V6Zm0 5.5a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-1Zm5 0a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-1Zm0 5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1Zm0-11a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V6Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Region)} viewBox="0 0 16 16" fill="currentColor" stroke="none">
                <path
                    d="M4 5h8a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M1.5 1h13a.5.5 0 1 1 0 1h-13a.5.5 0 0 1 0-1m0 13h13a.5.5 0 1 1 0 1h-13a.5.5 0 1 1 0-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Box)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path
                    d="M20.5021 5.92225 12 1 3.49793 5.92225 12 10.8445 20.5021 5.92225ZM2.5 7.6555V17.5L11 22.4211V12.5765L2.5 7.6555ZM13 22.4211 21.5 17.5V7.6555L13 12.5765V22.4211Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Mixing)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M3 18c0 .55.45 1 1 1h5v-2H4c-.55 0-1 .45-1 1M3 6c0 .55.45 1 1 1h9V5H4c-.55 0-1 .45-1 1m10 14v-1h7c.55 0 1-.45 1-1s-.45-1-1-1h-7v-1c0-.55-.45-1-1-1s-1 .45-1 1v4c0 .55.45 1 1 1s1-.45 1-1M7 10v1H4c-.55 0-1 .45-1 1s.45 1 1 1h3v1c0 .55.45 1 1 1s1-.45 1-1v-4c0-.55-.45-1-1-1s-1 .45-1 1m14 2c0-.55-.45-1-1-1h-9v2h9c.55 0 1-.45 1-1m-5-3c.55 0 1-.45 1-1V7h3c.55 0 1-.45 1-1s-.45-1-1-1h-3V4c0-.55-.45-1-1-1s-1 .45-1 1v4c0 .55.45 1 1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Vinyl)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 14.5c-2.49 0-4.5-2.01-4.5-4.5S9.51 7.5 12 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5m0-5.5c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Help)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m1 17h-2v-2h2zm2.07-7.75-.9.92c-.5.51-.86.97-1.04 1.69-.08.32-.13.68-.13 1.14h-2v-.5c0-.46.08-.9.22-1.31.2-.58.53-1.1.95-1.52l1.24-1.26c.46-.44.68-1.1.55-1.8-.13-.72-.69-1.33-1.39-1.53-1.11-.31-2.14.32-2.47 1.27-.12.37-.43.65-.82.65h-.3C8.4 9 8 8.44 8.16 7.88c.43-1.47 1.68-2.59 3.23-2.83 1.52-.24 2.97.55 3.87 1.8 1.18 1.63.83 3.38-.19 4.4"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Metronome)} viewBox="2 3 52 52" fill="currentColor"
                    stroke="none">
                <path
                    d="M12.578 28.105L6.133 40.738c-.61 1.196-.914 2.461-.914 3.657c0 3.398 2.46 6.304 6.562 6.304H44.22c4.125 0 6.562-2.906 6.562-6.304c0-1.196-.304-2.461-.914-3.68L33.602 8.793C32.5 6.66 30.203 5.301 28 5.301c-2.18 0-4.5 1.36-5.578 3.492l-5.625 11.062l2.742 2.743l6.117-12.141c.492-1.008 1.36-1.664 2.344-1.664c.984 0 1.852.656 2.367 1.664l12.797 25.5H29.242L9.226 15.941c-.773-.773-1.828-.796-2.648 0c-.82.82-.773 1.899 0 2.696l17.344 17.32H12.836l2.555-5.04Zm17.39 4.899v-16.43c0-1.172-.702-1.922-1.874-1.922c-1.149 0-1.852.75-1.852 1.922v12.703ZM11.806 47.02c-1.735 0-2.742-1.313-2.742-2.766c0-.492.117-1.008.351-1.523l1.594-3.141l33.984-.047l1.594 3.188c.258.492.398 1.007.398 1.5c0 1.476-1.03 2.788-2.765 2.788Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.System)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19.5 12c0-.23-.01-.45-.03-.68l1.86-1.41c.4-.3.51-.86.26-1.3l-1.87-3.23c-.25-.44-.79-.62-1.25-.42l-2.15.91c-.37-.26-.76-.49-1.17-.68l-.29-2.31c-.06-.5-.49-.88-.99-.88h-3.73c-.51 0-.94.38-1 .88l-.29 2.31c-.41.19-.8.42-1.17.68l-2.15-.91c-.46-.2-1-.02-1.25.42L2.41 8.62c-.25.44-.14.99.26 1.3l1.86 1.41c-.02.22-.03.44-.03.67s.01.45.03.68l-1.86 1.41c-.4.3-.51.86-.26 1.3l1.87 3.23c.25.44.79.62 1.25.42l2.15-.91c.37.26.76.49 1.17.68l.29 2.31c.06.5.49.88.99.88h3.73c.5 0 .93-.38.99-.88l.29-2.31c.41-.19.8-.42 1.17-.68l2.15.91c.46.2 1 .02 1.25-.42l1.87-3.23c.25-.44.14-.99-.26-1.3l-1.86-1.41c.03-.23.04-.45.04-.68m-7.46 3.5c-1.93 0-3.5-1.57-3.5-3.5s1.57-3.5 3.5-3.5 3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Add)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18 13h-5v5c0 .55-.45 1-1 1s-1-.45-1-1v-5H6c-.55 0-1-.45-1-1s.45-1 1-1h5V6c0-.55.45-1 1-1s1 .45 1 1v5h5c.55 0 1 .45 1 1s-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Subtract)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18 13H6c-.55 0-1-.45-1-1s.45-1 1-1h12c.55 0 1 .45 1 1s-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.HighPass)} viewBox="-2 -2 20 20" fill="none"
                    stroke="currentColor"
                    stroke-width="1">
                <rect width={16} height={16} stroke="currentColor" stroke-opacity={0.2} fill="currentColor"
                      fill-opacity={0.05}
                      rx={3} ry={3}/>
                <path d="M15 8h-3C5.5 8 6 5 4 5s-3 8-3 8"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.LowShelf)} viewBox="-2 -2 20 20" fill="none"
                    stroke="currentColor"
                    stroke-width="1">
                <rect width={16} height={16} stroke="currentColor" stroke-opacity={0.2} fill="currentColor"
                      fill-opacity={0.05}
                      rx={3} ry={3}/>
                <path d="M1 3h4c3 0 3 5 6 5h4m0 0h-4c-3 0-3 5-6 5H1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Peak)} viewBox="-2 -2 20 20" fill="none" stroke="currentColor"
                    stroke-width="1">
                <rect width={16} height={16} stroke="currentColor" stroke-opacity={0.2} fill="currentColor"
                      fill-opacity={0.05}
                      rx={3} ry={3}/>
                <path d="M1 8h2c3 0 2-5 5-5s2 5 5 5h2m0 0h-2c-3 0-2 5-5 5S6 8 3 8H1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.HighShelf)} viewBox="-2 -2 20 20" fill="none"
                    stroke="currentColor"
                    stroke-width="1">
                <rect width={16} height={16} stroke="currentColor" stroke-opacity={0.2} fill="currentColor"
                      fill-opacity={0.05}
                      rx={3} ry={3}/>
                <path d="M15 13h-4c-3 0-3-5-6-5H1m0 0h4c3 0 3-5 6-5h4"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.LowPass)} viewBox="-2 -2 20 20" fill="none" stroke="currentColor"
                    stroke-width="1">
                <rect width={16} height={16} stroke="currentColor" stroke-opacity={0.2} fill="currentColor"
                      fill-opacity={0.05}
                      rx={3} ry={3}/>
                <path transform="matrix(-1,0,0,1,16,0)" d="M15 8h-3C5.5 8 6 5 4 5s-3 8-3 8"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.RoundUp)} viewBox="0 0 16 16" fill="currentColor"
                    stroke="none">
                <path
                    d="M8.864 3.481a1 1 0 0 0-1.728 0l-5.259 9.015A1.002 1.002 0 0 0 2.741 14h10.518a.998.998 0 0 0 .864-1.504L8.864 3.481Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.RoundDown)} viewBox="0 0 16 16" fill="currentColor"
                    stroke="none">
                <path transform="matrix(1,0,0,-1,0,16)"
                      d="M8.864 3.481a1 1 0 0 0-1.728 0l-5.259 9.015A1.002 1.002 0 0 0 2.741 14h10.518a.998.998 0 0 0 .864-1.504L8.864 3.481Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Mute)} viewBox="0 0 16 16"
                    stroke-linecap="round"
                    stroke-width={1}
                    stroke="currentColor"
                    fill="none">
                <path
                    d="M3,14L3,2.735C3,2.276 3.307,1.874 3.75,1.753C4.192,1.633 4.661,1.824 4.894,2.219C5.66,3.522 6.508,4.963 7.123,6.01C7.306,6.32 7.64,6.511 8,6.511C8.36,6.511 8.694,6.32 8.877,6.01C9.492,4.963 10.34,3.522 11.106,2.219C11.339,1.824 11.808,1.633 12.25,1.753C12.693,1.874 13,2.276 13,2.735C13,7.177 13,14 13,14"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Solo)}
                    viewBox="0 0 16 16"
                    stroke-linecap="round"
                    stroke-width={1}
                    stroke="currentColor"
                    fill="none">
                <path
                    d="M13,2L5.007,2C4.475,2 3.964,2.212 3.588,2.588C3.212,2.964 3,3.475 3,4.008C3,4.647 3,5.353 3,5.992C3,6.525 3.212,7.036 3.588,7.412C3.964,7.788 4.475,8 5.007,8C6.748,8 9.252,8 10.993,8C11.525,8 12.036,8.212 12.412,8.588C12.788,8.964 13,9.475 13,10.008C13,10.647 13,11.353 13,11.992C13,12.525 12.788,13.036 12.412,13.412C12.036,13.788 11.525,14 10.993,14C8.073,14 3,14 3,14"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Exclude)}
                    viewBox="2.75 2.75 10.5 10.5"
                    stroke-linecap="round"
                    stroke-width={1}
                    stroke="currentColor"
                    fill="none">
                <path d="M10.5,4L6.5,4C6.5,4 5,3.968 5,5.468L5,10.468C5,10.468 5,11.968 6.5,11.968L10.5,11.968"/>
                <path d="M9.5,7.968L5,7.968"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Menu)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Pointer)} viewBox="0 0 24 24">
                <path fill="currentColor"
                      d="M3.039 4.277L6.943 17.84c.185.837.92 1.516 1.831 1.642l.17.016a2.2 2.2 0 0 0 1.982-1.006l.045-.078l1.4-2.072l4.05 4.05a2.067 2.067 0 0 0 2.924 0l1.047-1.047c.388-.388.606-.913.606-1.461l-.008-.182a2.067 2.067 0 0 0-.598-1.28l-4.047-4.048l2.103-1.412c.726-.385 1.18-1.278 1.053-2.189A2.2 2.2 0 0 0 17.8 6.928L4.276 3.038a1 1 0 0 0-1.236 1.24z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Eraser)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M13.9999 18.9966H20.9999V20.9966H11.9999L8.00229 20.9991L1.51457 14.5113C1.12405 14.1208 1.12405 13.4877 1.51457 13.0971L12.1212 2.49053C12.5117 2.1 13.1449 2.1 13.5354 2.49053L21.3136 10.2687C21.7041 10.6592 21.7041 11.2924 21.3136 11.6829L13.9999 18.9966ZM15.6567 14.5113L19.1922 10.9758L12.8283 4.61185L9.29275 8.14738L15.6567 14.5113Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Scissors)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M12 14.1179L9.68347 16.4345C9.88726 16.9144 10 17.4423 10 17.9966C10 20.2058 8.20914 21.9966 6 21.9966C3.79086 21.9966 2 20.2058 2 17.9966C2 15.7875 3.79086 13.9966 6 13.9966C6.55427 13.9966 7.08222 14.1094 7.56215 14.3131L9.87868 11.9966L4.21142 6.32936C3.43037 5.54831 3.43037 4.28198 4.21142 3.50093L4.91852 2.79382L12 9.8753L19.0815 2.79382L19.7886 3.50093C20.5696 4.28198 20.5696 5.54831 19.7886 6.32936L14.1213 11.9966L16.4379 14.3131C16.9178 14.1094 17.4457 13.9966 18 13.9966C20.2091 13.9966 22 15.7875 22 17.9966C22 20.2058 20.2091 21.9966 18 21.9966C15.7909 21.9966 14 20.2058 14 17.9966C14 17.4423 14.1127 16.9144 14.3165 16.4345L12 14.1179ZM6 19.9966C7.10457 19.9966 8 19.1012 8 17.9966C8 16.892 7.10457 15.9966 6 15.9966C4.89543 15.9966 4 16.892 4 17.9966C4 19.1012 4.89543 19.9966 6 19.9966ZM18 19.9966C19.1046 19.9966 20 19.1012 20 17.9966C20 16.892 19.1046 15.9966 18 15.9966C16.8954 15.9966 16 16.892 16 17.9966C16 19.1012 16.8954 19.9966 18 19.9966Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Tape)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M10.8293 13C10.9398 12.6872 11 12.3506 11 12C11 10.3431 9.65685 9 8 9C6.34315 9 5 10.3431 5 12C5 13.6569 6.34315 15 8 15H16C17.6569 15 19 13.6569 19 12C19 10.3431 17.6569 9 16 9C14.3431 9 13 10.3431 13 12C13 12.3506 13.0602 12.6872 13.1707 13H10.8293ZM3 3H21C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3ZM16 13C15.4477 13 15 12.5523 15 12C15 11.4477 15.4477 11 16 11C16.5523 11 17 11.4477 17 12C17 12.5523 16.5523 13 16 13ZM8 13C7.44772 13 7 12.5523 7 12C7 11.4477 7.44772 11 8 11C8.55228 11 9 11.4477 9 12C9 12.5523 8.55228 13 8 13Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.TapeReel)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path fill-rule="evenodd" d="M11 2a9.5 9.5 0 1 0 5.4 17.3Q18 22 21 22a1 1 0 0 0 0-2q-1.9 0-3.1-2A9.5 9.5 0 0 0 11 2m0 1.8a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6m-4.3 7.4a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6m8.6 0a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6M11 10.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 1 0 0-2.2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CollapseDown)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M15.88 9.29 12 13.17 8.12 9.29a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.59 4.59c.39.39 1.02.39 1.41 0l4.59-4.59c.39-.39.39-1.02 0-1.41-.39-.38-1.03-.39-1.42 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.FileList)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 9h4c.55 0 1-.45 1-1s-.45-1-1-1h-4c-.55 0-1 .45-1 1s.45 1 1 1m0 4h4c.55 0 1-.45 1-1s-.45-1-1-1h-4c-.55 0-1 .45-1 1s.45 1 1 1m0 4h4c.55 0 1-.45 1-1s-.45-1-1-1h-4c-.55 0-1 .45-1 1s.45 1 1 1M7 7h2v2H7zm0 4h2v2H7zm0 4h2v2H7zM20 3H4c-.55 0-1 .45-1 1v16c0 .55.45 1 1 1h16c.55 0 1-.45 1-1V4c0-.55-.45-1-1-1m-1 16H5V5h14z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Close)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18.3 5.71a.996.996 0 0 0-1.41 0L12 10.59 7.11 5.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41L10.59 12 5.7 16.89c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0L12 13.41l4.89 4.89c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L13.41 12l4.89-4.89c.38-.38.38-1.02 0-1.4"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.DragConnections)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 5V4c0-.55-.45-1-1-1h-2c-.55 0-1 .45-1 1v1c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1h1v6.91c0 1.04-.76 1.98-1.79 2.08-1.2.12-2.21-.82-2.21-1.99V7.14c0-2.13-1.61-3.99-3.74-4.13C6.93 2.86 5 4.7 5 7v7H4c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1v1c0 .55.45 1 1 1h2c.55 0 1-.45 1-1v-1c.55 0 1-.45 1-1v-3c0-.55-.45-1-1-1H7V7.09c0-1.04.76-1.98 1.79-2.08C9.99 4.89 11 5.83 11 7v9.86c0 2.13 1.61 3.99 3.74 4.13C17.07 21.14 19 19.3 19 17v-7h1c.55 0 1-.45 1-1V6c0-.55-.45-1-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Heart)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M13.35 20.13c-.76.69-1.93.69-2.69-.01l-.11-.1C5.3 15.27 1.87 12.16 2 8.28c.06-1.7.93-3.33 2.34-4.29 2.64-1.8 5.9-.96 7.66 1.1 1.76-2.06 5.02-2.91 7.66-1.1 1.41.96 2.28 2.59 2.34 4.29.14 3.88-3.3 6.99-8.55 11.76z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Merge)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8.71 7.71a.996.996 0 0 1 0-1.41l2.59-2.59c.39-.39 1.02-.39 1.41 0L15.3 6.3c.39.39.39 1.02 0 1.41s-1.02.39-1.41 0L13 6.83v5.1c0 1.06.42 2.08 1.17 2.83l4.12 4.12c.39.39.39 1.02 0 1.41s-1.02.39-1.41 0L12 15.41l-4.88 4.88c-.39.39-1.02.39-1.41 0a.996.996 0 0 1 0-1.41l4.12-4.12c.75-.75 1.17-1.77 1.17-2.83v-5.1l-.88.88c-.39.39-1.02.39-1.41 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.SpeakerHeadphone)} viewBox="2 2 20 20" fill="currentColor">
                <path
                    d="M12.192 21h-.346q-.666 0-1.14-.475t-.475-1.14V15.46q0-2.243 1.572-3.813q1.571-1.571 3.817-1.571t3.813 1.57T21 15.463v3.923q0 .666-.475 1.14t-1.14.475h-.346q-.344 0-.576-.232t-.232-.576v-2.769q0-.343.232-.575q.232-.233.576-.233h1.077v-1.154q0-1.875-1.313-3.187t-3.187-1.313t-3.188 1.313t-1.312 3.187v1.154h1.076q.344 0 .576.232q.232.233.232.576v2.77q0 .342-.232.575t-.576.232M8.618 8.5q.545 0 .925-.382t.38-.928t-.382-.926t-.928-.38t-.926.383q-.38.382-.38.927q0 .546.383.926t.928.38M7.846 19H4.612q-.668 0-1.14-.475Q3 18.052 3 17.386V4.615q0-.666.475-1.14T4.615 3h8q.667 0 1.141.475t.475 1.14V7.82q-1.367.252-2.532.925t-2.012 1.687q-.24-.09-.51-.145t-.561-.055q-1.323 0-2.258.935t-.935 2.257q0 1.139.69 1.986q.689.847 1.733 1.105zm.77-7.77q.124 0 .22.016q.097.015.222.046q-.543.862-.857 1.84q-.315.98-.338 2.082v.269q-.629-.24-1.034-.795q-.406-.554-.406-1.265q0-.913.64-1.553q.639-.64 1.552-.64"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.AudioBus)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m17 16-4-4V8.82c1.35-.49 2.26-1.89 1.93-3.46-.25-1.18-1.23-2.12-2.42-2.32C10.63 2.73 9 4.17 9 6c0 1.3.84 2.4 2 2.82V12l-4 4H4c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1v-2.05l4-4.2 4 4.2V20c0 .55.45 1 1 1h3c.55 0 1-.45 1-1v-3c0-.55-.45-1-1-1z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.DrumSet)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <circle cx={12} cy={16} r={5.4}/>
                <path d="M1 6q3-4 7 0v1H5v10l1 2-1.4 1-1-1.8L2 20l-1-1 2-2V7H1zm15 0q4-3 7 0v1h-2v10l2 2-1 1-1.6-1.8-1 1.8-1.4-1 1-2V7h-3zM6.5 8q0-1 1-1H11v2.3q-2.5.3-4.5 2.4zM13 7h3.5q1 0 1 1v3.7q-2-2.1-4.5-2.4z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.BassGuitar)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M16 4.5 20 2a1.5 1.5 0 0 1 2 2l-3 3.5-1.5.1-6.1 6.1c.7 1.2 2.1.8 3.1.1.6-.5 1.2 0 .9.8-1.2 3.1-4.2 2.1-5.2 4.5C7 26-2 18 4 14c2.8-1.8 1.5-4.9 5.3-6.6.8-.4 1.3.3.7.9-1.2 1.3-1.1 2.4-.3 2.9L16 5z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Guitar)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path fill-rule="evenodd" d="M17 3.5 20 2l2 2-1.5 3-2 .4-5 5.1C16 16 12 16 11.5 18 10 26 0 20 2.3 15 3.4 12.6 5.7 13.5 6.5 11 7.2 8.8 9 8 11.5 9.6l5.1-5.1zM9.5 11.7a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Saxophone)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path fill-rule="evenodd" d="M2 5q0-1 3-1.5C8 1 13 2 12.5 7L12 16c0 2 1.5 2 2 0l1-5c-2-3 1-4 4-2.5s4.5 4.5 1.5 5.2L18 19c-3 5.8-11.7 3-10.6-3L10 6Q10 3 6 5.5L3 6Q2 6 2 5m14 4.4c-.6 1 4 3.4 4.5 2.5S16.6 8.4 16 9.4"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Microphone)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3m5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.New)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M14.59 2.59c-.38-.38-.89-.59-1.42-.59H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8.83c0-.53-.21-1.04-.59-1.41zM15 16h-2v2c0 .55-.45 1-1 1s-1-.45-1-1v-2H9c-.55 0-1-.45-1-1s.45-1 1-1h2v-2c0-.55.45-1 1-1s1 .45 1 1v2h2c.55 0 1 .45 1 1s-.45 1-1 1m-2-8V3.5L18.5 9H14c-.55 0-1-.45-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Piano)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m-5 11.5h.25V19h-4.5v-4.5H10c.55 0 1-.45 1-1V5h2v8.5c0 .55.45 1 1 1M5 5h2v8.5c0 .55.45 1 1 1h.25V19H5zm14 14h-3.25v-4.5H16c.55 0 1-.45 1-1V5h2z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ExpandWidth)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M2 6L2 18H4L4 6H2ZM9.44975 7.05025L4.5 12L9.44727 16.9473L9.44826 13H14.5501L14.55 16.9492L19.5 11.9995L14.5503 7.04976L14.5502 11H9.44876L9.44975 7.05025ZM20 6H22V18H20V6Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.OpenDAW)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M8,3L8,21C8,22.104 7.104,23 6,23L3,23C1.896,23 1,22.104 1,21L1,3C1,1.896 1.896,1 3,1L6,1C7.104,1 8,1.896 8,3Z"/>
                <path
                    d="M23,3L23,11C23,12.104 22.104,13 21,13L12,13C10.896,13 10,12.104 10,11L10,3C10,1.896 10.896,1 12,1L21,1C22.104,1 23,1.896 23,3ZM22,3C22,2.448 21.552,2 21,2L12,2C11.448,2 11,2.448 11,3L11,11C11,11.552 11.448,12 12,12L21,12C21.552,12 22,11.552 22,11L22,3Z"/>
                <path
                    d="M23,17L23,21C23,22.104 22.104,23 21,23L12,23C10.896,23 10,22.104 10,21L10,17C10,15.896 10.896,15 12,15L21,15C22.104,15 23,15.896 23,17Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.OpenDrum)} viewBox="0 0 24 24" fill="currentColor">
                <circle cx="4.5" cy="4.5" r="1"/>
                <circle cx="12" cy="4.5" r="1.56"/>
                <circle cx="19.5" cy="4.5" r="2.13"/>
                <circle cx="4.5" cy="12" r="2.69"/>
                <circle cx="12" cy="12" r="3.25"/>
                <circle cx="19.5" cy="12" r="2.69"/>
                <circle cx="4.5" cy="19.5" r="2.13"/>
                <circle cx="12" cy="19.5" r="1.56"/>
                <circle cx="19.5" cy="19.5" r="1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Automation)} viewBox="0 0 48 48" fill="currentColor"
                    stroke="none">
                <path fill-rule="evenodd" clip-rule="evenodd"
                      d="M18.98 2.458c.805-.423 2.358-.958 5.02-.958s4.215.536 5.022.958c.612.32.97.83 1.174 1.256c.29.605.925 1.97 1.48 3.449a18.5 18.5 0 0 1 3.063 1.771c1.56-.26 3.062-.39 3.731-.443c.47-.036 1.09.02 1.675.39c.77.486 2.01 1.563 3.34 3.869s1.644 3.918 1.681 4.828c.029.69-.234 1.255-.5 1.645a45 45 0 0 1-2.25 3.01a18.7 18.7 0 0 1 0 3.534a45 45 0 0 1 2.25 3.01c.267.39.529.955.5 1.645c-.037.91-.35 2.522-1.68 4.828c-1.332 2.306-2.572 3.383-3.341 3.87c-.584.37-1.204.425-1.675.389a45 45 0 0 1-3.731-.443a18.5 18.5 0 0 1-3.063 1.771a45 45 0 0 1-1.48 3.449c-.204.426-.562.935-1.174 1.256c-.807.423-2.36.958-5.022.958s-4.215-.535-5.022-.958c-.612-.32-.97-.83-1.174-1.256c-.29-.605-.925-1.97-1.48-3.449a18.5 18.5 0 0 1-3.063-1.771c-1.56.26-3.062.39-3.732.443c-.47.036-1.09-.02-1.674-.39c-.77-.486-2.01-1.563-3.34-3.869s-1.645-3.918-1.682-4.828c-.028-.69.234-1.255.5-1.645a45 45 0 0 1 2.25-3.01a18.7 18.7 0 0 1 0-3.534a45 45 0 0 1-2.25-3.01c-.266-.39-.528-.954-.5-1.645c.038-.91.35-2.522 1.681-4.828s2.572-3.383 3.341-3.87c.584-.37 1.204-.425 1.675-.389c.67.052 2.17.184 3.73.443a18.5 18.5 0 0 1 3.064-1.771a45 45 0 0 1 1.48-3.449c.204-.426.562-.935 1.174-1.256m2.278 14.333c-1.63-.631-3.156.353-3.405 2.083A36 36 0 0 0 17.5 24c0 2.078.163 3.81.353 5.126c.25 1.73 1.775 2.714 3.405 2.084c1.144-.443 2.686-1.133 4.713-2.21c1.937-1.03 3.432-1.941 4.56-2.695c1.758-1.175 1.758-3.435 0-4.61c-1.128-.754-2.623-1.665-4.56-2.695c-2.027-1.077-3.569-1.767-4.713-2.21"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Embed)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M21.29 4.12 16.7 8.71l1.59 1.59c.63.63.18 1.71-.71 1.71H13c-.55 0-1-.45-1-1v-4.6c0-.89 1.08-1.34 1.71-.71l1.59 1.59 4.59-4.59c.39-.39 1.02-.39 1.41 0 .38.4.38 1.03-.01 1.42M4.12 21.29l4.59-4.59 1.59 1.59c.63.63 1.71.18 1.71-.71V13c0-.55-.45-1-1-1h-4.6c-.89 0-1.34 1.08-.71 1.71l1.59 1.59-4.59 4.59c-.39.39-.39 1.02 0 1.41.4.38 1.03.38 1.42-.01"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Popout)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18 19H6c-.55 0-1-.45-1-1V6c0-.55.45-1 1-1h5c.55 0 1-.45 1-1s-.45-1-1-1H5c-1.11 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-6c0-.55-.45-1-1-1s-1 .45-1 1v5c0 .55-.45 1-1 1M14 4c0 .55.45 1 1 1h2.59l-9.13 9.13c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0L19 6.41V9c0 .55.45 1 1 1s1-.45 1-1V4c0-.55-.45-1-1-1h-5c-.55 0-1 .45-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Minimized)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M23,5L23,19C23,21.209 21.209,23 19,23L5,23C2.791,23 1,21.209 1,19L1,5C1,2.791 2.791,1 5,1L19,1C21.209,1 23,2.791 23,5ZM20.917,5C20.917,3.941 20.059,3.083 19,3.083L5,3.083C3.941,3.083 3.083,3.941 3.083,5L3.083,19C3.083,20.059 3.941,20.917 5,20.917L19,20.917C20.059,20.917 20.917,20.059 20.917,19L20.917,5Z"/>
                <path
                    d="M19,17L19,18C19,18.552 18.552,19 18,19L6,19C5.448,19 5,18.552 5,18L5,17C5,16.448 5.448,16 6,16L18,16C18.552,16 19,16.448 19,17Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Maximized)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M23,5L23,19C23,21.209 21.209,23 19,23L5,23C2.791,23 1,21.209 1,19L1,5C1,2.791 2.791,1 5,1L19,1C21.209,1 23,2.791 23,5ZM20.917,5C20.917,3.941 20.059,3.083 19,3.083L5,3.083C3.941,3.083 3.083,3.941 3.083,5L3.083,19C3.083,20.059 3.941,20.917 5,20.917L19,20.917C20.059,20.917 20.917,20.059 20.917,19L20.917,5Z"/>
                <path
                    d="M19,6L19,18C19,18.552 18.552,19 18,19L6,19C5.448,19 5,18.552 5,18L5,6C5,5.448 5.448,5 6,5L18,5C18.552,5 19,5.448 19,6Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Search)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M15.5 14h-.79l-.28-.27c1.2-1.4 1.82-3.31 1.48-5.34-.47-2.78-2.79-5-5.59-5.34-4.23-.52-7.79 3.04-7.27 7.27.34 2.8 2.56 5.12 5.34 5.59 2.03.34 3.94-.28 5.34-1.48l.27.28v.79l4.25 4.25c.41.41 1.08.41 1.49 0s.41-1.08 0-1.49zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Generator)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m19.46 8 .79-1.75L22 5.46c.39-.18.39-.73 0-.91l-1.75-.79L19.46 2c-.18-.39-.73-.39-.91 0l-.79 1.75-1.76.79c-.39.18-.39.73 0 .91l1.75.79.79 1.76c.18.39.74.39.92 0M11.5 9.5 9.91 6c-.35-.78-1.47-.78-1.82 0L6.5 9.5 3 11.09c-.78.36-.78 1.47 0 1.82l3.5 1.59L8.09 18c.36.78 1.47.78 1.82 0l1.59-3.5 3.5-1.59c.78-.36.78-1.47 0-1.82zm7.04 6.5-.79 1.75-1.75.79c-.39.18-.39.73 0 .91l1.75.79.79 1.76c.18.39.73.39.91 0l.79-1.75 1.76-.79c.39-.18.39-.73 0-.91l-1.75-.79-.79-1.76c-.18-.39-.74-.39-.92 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Note)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 5v8.55c-.94-.54-2.1-.75-3.33-.32-1.34.48-2.37 1.67-2.61 3.07-.46 2.74 1.86 5.08 4.59 4.65 1.96-.31 3.35-2.11 3.35-4.1V7h2c1.1 0 2-.9 2-2s-.9-2-2-2h-2c-1.1 0-2 .9-2 2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Groove)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="m17.4 1.86l-1.29 1.53l4.6 3.86L22 5.72zm-10.8 0L2 5.71l1.29 1.53l4.59-3.85zM12 4a9 9 0 0 0-9 9a9 9 0 0 0 9 9c.33 0 .67 0 1-.06v-2c-.33.06-.67.06-1 .06a7 7 0 0 1-7-7a7 7 0 0 1 7-7c3.1 0 5.83 2.03 6.71 5h2.07C19.85 6.9 16.2 4 12 4m11 11h-3v5.5a2.5 2.5 0 0 1-2.5 2.5a2.5 2.5 0 0 1-2.5-2.5a2.5 2.5 0 0 1 2.5-2.5c.54 0 1.07.18 1.5.5V13h4zM11.5 8v5.25l-4 2.37l.75 1.23L13 14V8z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Table)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M10 10.02h5V21h-5zM17 21h3c1.1 0 2-.9 2-2v-9h-5zm3-18H5c-1.1 0-2 .9-2 2v3h19V5c0-1.1-.9-2-2-2M3 19c0 1.1.9 2 2 2h3V10H3z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.MainMenu)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M4 18h16c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1s.45 1 1 1m0-5h16c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1s.45 1 1 1M3 7c0 .55.45 1 1 1h16c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Exit)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M5 5h6c.55 0 1-.45 1-1s-.45-1-1-1H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h6c.55 0 1-.45 1-1s-.45-1-1-1H5z"/>
                <path d="m20.65 11.65-2.79-2.79c-.32-.32-.86-.1-.86.35V11h-7c-.55 0-1 .45-1 1s.45 1 1 1h7v1.79c0 .45.54.67.85.35l2.79-2.79c.2-.19.2-.51.01-.7"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Start)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M4 9c1.31 0 2.42.83 2.83 2H22v2H6.83A2.99 2.99 0 0 1 4 15a3 3 0 0 1-3-3a3 3 0 0 1 3-3"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Duration)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M10 3h4c.55 0 1-.45 1-1s-.45-1-1-1h-4c-.55 0-1 .45-1 1s.45 1 1 1m9.03 4.39.75-.75c.38-.38.39-1.01 0-1.4l-.01-.01c-.39-.39-1.01-.38-1.4 0l-.75.75C16.07 4.74 14.12 4 12 4c-4.8 0-8.88 3.96-9 8.76C2.87 17.84 6.94 22 12 22c4.98 0 9-4.03 9-9 0-2.12-.74-4.07-1.97-5.61M13 13c0 .55-.45 1-1 1s-1-.45-1-1V9c0-.55.45-1 1-1s1 .45 1 1z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Velocity)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M5 18.5a1.5 1.5 0 0 0 0 3h14a1.5 1.5 0 0 0 0-3zm12.303-7.556a1.5 1.5 0 0 0-2.121 0L13.5 12.625V4a1.5 1.5 0 0 0-3 0v8.626l-1.682-1.682a1.5 1.5 0 1 0-2.122 2.121l4.243 4.243a1.5 1.5 0 0 0 2.121 0l4.243-4.243a1.5 1.5 0 0 0 0-2.121"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Random)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M10.59 9.17 6.12 4.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.46 4.46zm4.76-4.32 1.19 1.19L4.7 17.88c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0L17.96 7.46l1.19 1.19c.31.31.85.09.85-.36V4.5c0-.28-.22-.5-.5-.5h-3.79c-.45 0-.67.54-.36.85m-.52 8.56-1.41 1.41 3.13 3.13-1.2 1.2c-.31.31-.09.85.36.85h3.79c.28 0 .5-.22.5-.5v-3.79c0-.45-.54-.67-.85-.35l-1.19 1.19z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Divide)} viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="6" r="2.25"/>
                <circle cx="12" cy="18" r="2.25"/>
                <path d="M18 10H6a2 2 0 0 0 0 4h12a2 2 0 0 0 0-4"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Curve)} viewBox="0 0 256 256" fill="currentColor"
                    fill-rule="evenodd">
                <path
                    d="M233 64.5h-28.495c-18.104 0-32.517 4.04-49.695 18.089c-15.765 12.892-30.941 31.655-39.559 46.948c-12.478 22.144-33.858 39.953-43.54 43.463c-9.68 3.51-23.202 3.5-30.711 3.5H25V192h23.5c9.747 0 26.265-.681 39.867-7.61c18.496-9.42 33.507-35.51 47.578-54.853c9.879-13.579 21.773-27.756 32.732-36.034C182.775 82.853 196.637 80 216.5 80H233z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Clips)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M23 5v14a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4ZM6 4a2 2 0 1 0 .001 4.001A2 2 0 0 0 6 4Zm0 12a2 2 0 1 0 .001 4.001A2 2 0 0 0 6 16Zm0-6a2 2 0 1 0 .001 4.001A2 2 0 0 0 6 10Zm12-6a2 2 0 1 0 .001 4.001A2 2 0 0 0 18 4Zm-6 0a2 2 0 1 0 .001 4.001A2 2 0 0 0 12 4Zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 12 10Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Primary)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M23 5v14a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4ZM6 8h12a2 2 0 0 0 0-4H6a2 2 0 0 0 0 4Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.NoAudio)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M3.63 3.63c-.39.39-.39 1.02 0 1.41L7.29 8.7 7 9H4c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71v-4.17l4.18 4.18c-.49.37-1.02.68-1.6.91-.36.15-.58.53-.58.92 0 .72.73 1.18 1.39.91.8-.33 1.55-.77 2.22-1.31l1.34 1.34c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L5.05 3.63c-.39-.39-1.02-.39-1.42 0M19 12c0 .82-.15 1.61-.41 2.34l1.53 1.53c.56-1.17.88-2.48.88-3.87 0-3.83-2.4-7.11-5.78-8.4-.59-.23-1.22.23-1.22.86v.19c0 .38.25.71.61.85C17.18 6.54 19 9.06 19 12m-8.71-6.29-.17.17L12 7.76V6.41c0-.89-1.08-1.33-1.71-.7M16.5 12c0-1.77-1.02-3.29-2.5-4.03v1.79l2.48 2.48c.01-.08.02-.16.02-.24"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Unknown)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M7.92 7.54c-.8-.34-1.14-1.33-.66-2.05C8.23 4.05 9.85 3 11.99 3c2.35 0 3.96 1.07 4.78 2.41.7 1.15 1.11 3.3.03 4.9-1.2 1.77-2.35 2.31-2.97 3.45-.15.27-.24.49-.3.94-.09.73-.69 1.3-1.43 1.3-.87 0-1.58-.75-1.48-1.62.06-.51.18-1.04.46-1.54.77-1.39 2.25-2.21 3.11-3.44.91-1.29.4-3.7-2.18-3.7-1.17 0-1.93.61-2.4 1.34-.35.57-1.08.75-1.69.5M14 20c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Sun)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5M2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1m18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1M11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1m0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1M5.99 4.58c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41zm12.37 12.37c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0 .39-.39.39-1.03 0-1.41zm1.06-10.96c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0zM7.05 18.36c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Book)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M17.5 4.5c-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5-1.45 0-2.99.22-4.28.79C1.49 5.62 1 6.33 1 7.14v11.28c0 1.3 1.22 2.26 2.48 1.94.98-.25 2.02-.36 3.02-.36 1.56 0 3.22.26 4.56.92.6.3 1.28.3 1.87 0 1.34-.67 3-.92 4.56-.92 1 0 2.04.11 3.02.36 1.26.33 2.48-.63 2.48-1.94V7.14c0-.81-.49-1.52-1.22-1.85-1.28-.57-2.82-.79-4.27-.79M21 17.23c0 .63-.58 1.09-1.2.98-.75-.14-1.53-.2-2.3-.2-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5.92 0 1.83.09 2.7.28.46.1.8.51.8.98z"/>
                <path d="M13.98 11.01c-.32 0-.61-.2-.71-.52-.13-.39.09-.82.48-.94 1.54-.5 3.53-.66 5.36-.45.41.05.71.42.66.83s-.42.71-.83.66c-1.62-.19-3.39-.04-4.73.39-.08.01-.16.03-.23.03m0 2.66c-.32 0-.61-.2-.71-.52-.13-.39.09-.82.48-.94 1.53-.5 3.53-.66 5.36-.45.41.05.71.42.66.83s-.42.71-.83.66c-1.62-.19-3.39-.04-4.73.39-.08.02-.16.03-.23.03m0 2.66c-.32 0-.61-.2-.71-.52-.13-.39.09-.82.48-.94 1.53-.5 3.53-.66 5.36-.45.41.05.71.42.66.83s-.42.7-.83.66c-1.62-.19-3.39-.04-4.73.39-.08.02-.16.03-.23.03"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.UserFolder)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 6h-8l-1.41-1.41C10.21 4.21 9.7 4 9.17 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-5 3c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2m4 8h-8v-1c0-1.33 2.67-2 4-2s4 .67 4 2z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CloudFolder)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96M19 18H6c-2.21 0-4-1.79-4-4s1.79-4 4-4h.71C7.37 7.69 9.48 6 12 6c3.04 0 5.5 2.46 5.5 5.5v.5H19c1.66 0 3 1.34 3 3s-1.34 3-3 3"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Run)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m-3.17 12 .57-2.5 2.1 2v5c0 .55.45 1 1 1s1-.45 1-1v-5.64c0-.55-.22-1.07-.62-1.45l-1.48-1.41.6-3c1.07 1.24 2.62 2.13 4.36 2.41.6.09 1.14-.39 1.14-1 0-.49-.36-.9-.85-.98-1.52-.25-2.78-1.15-3.45-2.33l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L7.21 7.76c-.74.32-1.22 1.04-1.22 1.85v2.37c0 .55.45 1 1 1s1-.45 1-1v-2.4l1.8-.7-1.6 8.1-3.92-.8c-.54-.11-1.07.24-1.18.78V17c-.11.54.24 1.07.78 1.18l4.11.82c1.06.21 2.1-.46 2.34-1.52"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Insert)}
                    viewBox="-1 -1 18 18"
                    fill="currentColor">
                <path d="M8 0L3 3.143v4.714L8 11l5-3.143V3.143zm0 1.238l3.647 2.293L8 5.707 4.356 3.531z"
                      fill-rule="evenodd"/>
                <path
                    d="M10 12l-4.364.001c.304.664.643 1.34 1.018 2.028.376.681.764 1.338 1.164 1.971.392-.633.776-1.29 1.152-1.971.375-.689.719-1.365 1.03-2.029z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.InsertDown)}
                    viewBox="5 5 14 14"
                    fill="currentColor">
                <path
                    d="M12 15.0006L7.75732 10.758L9.17154 9.34375L12 12.1722L14.8284 9.34375L16.2426 10.758L12 15.0006Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Stack)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12.6 18.06c-.36.28-.87.28-1.23 0l-6.15-4.78a.991.991 0 0 0-1.22 0c-.51.4-.51 1.17 0 1.57l6.76 5.26c.72.56 1.73.56 2.46 0l6.76-5.26c.51-.4.51-1.17 0-1.57l-.01-.01a.991.991 0 0 0-1.22 0zm.63-3.02 6.76-5.26c.51-.4.51-1.18 0-1.58l-6.76-5.26c-.72-.56-1.73-.56-2.46 0L4.01 8.21c-.51.4-.51 1.18 0 1.58l6.76 5.26c.72.56 1.74.56 2.46-.01"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.EditBox)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M14 11c0 .55-.45 1-1 1H4c-.55 0-1-.45-1-1s.45-1 1-1h9c.55 0 1 .45 1 1M3 7c0 .55.45 1 1 1h9c.55 0 1-.45 1-1s-.45-1-1-1H4c-.55 0-1 .45-1 1m7 8c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1s.45 1 1 1h5c.55 0 1-.45 1-1m8.01-2.13.71-.71c.39-.39 1.02-.39 1.41 0l.71.71c.39.39.39 1.02 0 1.41l-.71.71zm-.71.71-5.16 5.16c-.09.09-.14.21-.14.35v1.41c0 .28.22.5.5.5h1.41c.13 0 .26-.05.35-.15l5.16-5.16z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Delete)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2zM18 4h-2.5l-.71-.71c-.18-.18-.44-.29-.7-.29H9.91c-.26 0-.52.11-.7.29L8.5 4H6c-.55 0-1 .45-1 1s.45 1 1 1h12c.55 0 1-.45 1-1s-.45-1-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Time)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2M12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8m-.22-13h-.06c-.4 0-.72.32-.72.72v4.72c0 .35.18.68.49.86l4.15 2.49c.34.2.78.1.98-.24.21-.34.1-.79-.25-.99l-3.87-2.3V7.72c0-.4-.32-.72-.72-.72"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.EQ)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 20c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2s-2 .9-2 2v12c0 1.1.9 2 2 2m-6 0c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2s-2 .9-2 2v4c0 1.1.9 2 2 2m10-9v7c0 1.1.9 2 2 2s2-.9 2-2v-7c0-1.1-.9-2-2-2s-2 .9-2 2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Cube)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M2 6c.55 0 1-.45 1-1V4c0-.55.45-1 1-1h1c.55 0 1-.45 1-1s-.45-1-1-1H4C2.34 1 1 2.34 1 4v1c0 .55.45 1 1 1m3 15H4c-.55 0-1-.45-1-1v-1c0-.55-.45-1-1-1s-1 .45-1 1v1c0 1.66 1.34 3 3 3h1c.55 0 1-.45 1-1s-.45-1-1-1M20 1h-1c-.55 0-1 .45-1 1s.45 1 1 1h1c.55 0 1 .45 1 1v1c0 .55.45 1 1 1s1-.45 1-1V4c0-1.66-1.34-3-3-3m2 17c-.55 0-1 .45-1 1v1c0 .55-.45 1-1 1h-1c-.55 0-1 .45-1 1s.45 1 1 1h1c1.66 0 3-1.34 3-3v-1c0-.55-.45-1-1-1m-3-3.13V9.13c0-.72-.38-1.38-1-1.73l-5-2.88c-.31-.18-.65-.27-1-.27s-.69.09-1 .27L6 7.39c-.62.36-1 1.02-1 1.74v5.74c0 .72.38 1.38 1 1.73l5 2.88c.31.18.65.27 1 .27s.69-.09 1-.27l5-2.88c.62-.35 1-1.01 1-1.73m-8 2.3-4-2.3v-4.63l4 2.33zm1-6.33L8.04 8.53 12 6.25l3.96 2.28zm5 4.03-4 2.3v-4.6l4-2.33z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.NanoWave)}
                    viewBox="50 50 900 900" fill="currentColor">
                <path
                    d="M500,916c-50.1,0-95.93-45.16-129-127.17-31.26-77.41-48.47-180-48.47-288.83S339.69,288.58,371,211.17C404.07,129.16,449.9,84,500,84s95.93,45.16,129,127.17c31.26,77.41,48.47,180,48.47,288.83s-17.21,211.42-48.47,288.83C595.93,870.84,550.1,916,500,916Zm0-800c-35.66,0-71.88,39.05-99.38,107.15-29.75,73.69-46.14,172-46.14,276.85s16.39,203.16,46.14,276.85C428.12,845,464.34,884,500,884s71.88-39,99.38-107.15c29.75-73.69,46.14-172,46.14-276.85s-16.39-203.16-46.14-276.85C571.88,155.05,535.66,116,500,116Z"/>
                <path
                    d="M263.37,785.93c-45.42,0-79.52-13.55-99-40.11-29.61-40.42-20.26-104.08,26.33-179.25,44-71,116.56-145.46,204.37-209.78l9.46,12.91-9.46-12.91c87.81-64.32,180.74-111,261.66-131.57,85.72-21.75,149.23-11.46,178.84,29s20.26,104.08-26.33,179.25c-44,71-116.56,145.46-204.37,209.78s-180.74,111-261.66,131.57C313.85,782.24,287.07,785.93,263.37,785.93ZM736.73,246.05c-20.94,0-45.22,3.36-72.11,10.18-77,19.54-166,64.42-250.61,126.37S259.8,515.87,217.93,583.42c-38.68,62.42-48.79,114.72-27.72,143.49s74,34.91,145.17,16.86c77-19.54,166-64.42,250.61-126.37S740.2,484.13,782.07,416.58c38.68-62.42,48.79-114.72,27.72-143.49C796.67,255.19,771.23,246.05,736.73,246.05Z"/>
                <path
                    d="M736.63,785.93c-23.7,0-50.47-3.69-79.87-11.15-80.92-20.52-173.85-67.25-261.66-131.57S234.71,504.39,190.73,433.43c-46.59-75.17-55.94-138.83-26.33-179.25s93.12-50.71,178.84-29c80.92,20.52,173.85,67.25,261.66,131.57S765.29,495.61,809.27,566.57c46.59,75.17,55.94,138.83,26.33,179.25C816.15,772.38,782.05,785.93,736.63,785.93ZM263.27,246.05c-34.5,0-59.94,9.14-73.06,27-21.07,28.77-11,81.07,27.72,143.49C259.8,484.13,329.43,555.45,414,617.4S587.59,724.23,664.62,743.77c71.19,18.05,124.1,11.91,145.17-16.86s11-81.07-27.72-143.49C740.2,515.87,670.57,444.55,586,382.6S412.41,275.77,335.38,256.23C308.49,249.42,284.21,246.05,263.27,246.05Z"/>
                <path
                    d="M500,593.32A93.32,93.32,0,1,1,593.32,500,93.43,93.43,0,0,1,500,593.32Zm0-154.64A61.32,61.32,0,1,0,561.32,500,61.39,61.39,0,0,0,500,438.68Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Midi)}
                    viewBox="-2 -2 28 28" fill="currentColor">
                <path
                    d="M21.775 7.517H24v8.966h-2.225zm-8.562 0h6.506c.66 0 1.045.57 1.045 1.247v6.607c0 .84-.35 1.112-1.112 1.112h-6.439v-5.696h2.225v3.505h3.135V9.54h-5.36zm-3.235 0h2.19v8.966h-2.19zM0 7.517h7.854c.66 0 1.045.57 1.045 1.247v7.72H6.708v-6.71H5.427v6.708H3.438V9.775H2.191v6.708H0z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.DinSlot)}
                    viewBox="1 1 22 22" fill="currentColor">
                <path
                    d="m12 2a10 10 0 0 1 10 10 10 10 0 0 1 -10 10 10 10 0 0 1 -10-10 10 10 0 0 1 10-10m8.18 10c0-3.82-2.63-7.04-6.18-7.93v1.93h-4v-1.93c-3.55.89-6.18 4.11-6.18 7.93a8.18 8.18 0 0 0 8.18 8.18 8.18 8.18 0 0 0 8.18-8.18m-13.18-1.36a1.36 1.36 0 0 1 1.36 1.36 1.36 1.36 0 0 1 -1.36 1.36c-.75 0-1.36-.61-1.36-1.36s.61-1.36 1.36-1.36m10 0a1.36 1.36 0 0 1 1.36 1.36 1.36 1.36 0 0 1 -1.36 1.36 1.36 1.36 0 0 1 -1.36-1.36 1.36 1.36 0 0 1 1.36-1.36m-8.64 3.63a1.37 1.37 0 0 1 1.37 1.37c0 .75-.61 1.36-1.37 1.36a1.36 1.36 0 0 1 -1.36-1.36c0-.76.61-1.37 1.36-1.37m7.28 0c.75 0 1.36.61 1.36 1.37a1.36 1.36 0 0 1 -1.36 1.36c-.76 0-1.37-.61-1.37-1.36a1.37 1.37 0 0 1 1.37-1.37m-3.64 1.37a1.36 1.36 0 0 1 1.36 1.36 1.36 1.36 0 0 1 -1.36 1.36 1.36 1.36 0 0 1 -1.36-1.36 1.36 1.36 0 0 1 1.36-1.36z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.VUMeter)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19.46 10a1 1 0 0 0-.07 1 7.55 7.55 0 0 1 .52 1.81 8 8 0 0 1-.69 4.73 1 1 0 0 1-.89.53H5.68a1 1 0 0 1-.89-.54A8 8 0 0 1 13 6.06a7.69 7.69 0 0 1 2.11.56 1 1 0 0 0 1-.07 1 1 0 0 0-.17-1.76A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0 .55-8.89 1 1 0 0 0-1.75-.11"/>
                <path d="M10.59 12.59a2 2 0 0 0 2.83 2.83l5.66-8.49z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Playfield)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M6 20q-.825 0-1.4125-.5875T4 18t.5875-1.4125T6 16t1.4125.5875T8 18t-.5875 1.4125T6 20m6 0q-.825 0-1.4125-.5875T10 18t.5875-1.4125T12 16t1.4125.5875T14 18t-.5875 1.4125T12 20m6 0q-.825 0-1.4125-.5875T16 18t.5875-1.4125T18 16t1.4125.5875T20 18t-.5875 1.4125T18 20M6 14q-.825 0-1.4125-.5875T4 12t.5875-1.4125T6 10t1.4125.5875T8 12t-.5875 1.4125T6 14m6 0q-.825 0-1.4125-.5875T10 12t.5875-1.4125T12 10t1.4125.5875T14 12t-.5875 1.4125T12 14m6 0q-.825 0-1.4125-.5875T16 12t.5875-1.4125T18 10t1.4125.5875T20 12t-.5875 1.4125T18 14M6 8q-.825 0-1.4125-.5875T4 6t.5875-1.4125T6 4t1.4125.5875T8 6t-.5875 1.4125T6 8m6 0q-.825 0-1.4125-.5875T10 6t.5875-1.4125T12 4t1.4125.5875T14 6t-.5875 1.4125T12 8m6 0q-.825 0-1.4125-.5875T16 6t.5875-1.4125T18 4t1.4125.5875T20 6t-.5875 1.4125T18 8"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Invert)}
                    viewBox="0 0 24 24"
                    fill="currentColor">
                <path d="M3 3h18v18H3V3zm16 4h-2v2h-2v2h-2v2h-2v2H9v2H7v2h12V7z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Headphone)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M3 12v7c0 1.1.9 2 2 2h2c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2H5v-1c0-3.87 3.13-7 7-7s7 3.13 7 7v1h-2c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h2c1.1 0 2-.9 2-2v-7c0-4.97-4.03-9-9-9s-9 4.03-9 9"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Stereo)}
                    viewBox="0 0 24 24"
                    fill="currentColor">
                <path
                    d="M12,4.805C13.057,4.29 14.245,4 15.5,4C19.915,4 23.5,7.585 23.5,12C23.5,16.415 19.915,20 15.5,20C14.245,20 13.057,19.71 12,19.195C10.943,19.71 9.755,20 8.5,20C4.085,20 0.5,16.415 0.5,12C0.5,7.585 4.085,4 8.5,4C9.755,4 10.943,4.29 12,4.805ZM10.003,17.81C8.462,16.351 7.5,14.287 7.5,12C7.5,9.713 8.462,7.649 10.003,6.19C9.523,6.066 9.019,6 8.5,6C5.189,6 2.5,8.689 2.5,12C2.5,15.311 5.189,18 8.5,18C9.019,18 9.522,17.934 10.003,17.81ZM12.501,17.197C13.383,17.708 14.408,18 15.5,18C18.811,18 21.5,15.311 21.5,12C21.5,8.689 18.811,6 15.5,6C14.408,6 13.383,6.292 12.501,6.803C10.708,7.841 9.5,9.781 9.5,12C9.5,14.219 10.708,16.159 12.501,17.197Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.AutoGain)}
                    viewBox="0 0 24 24"
                    fill="none">
                <path d="M2 12h1M4 9v6M6 7v10M8 10v4M10 12h1M12 11v2M14 9v6M16 12h1" stroke="currentColor"
                      stroke-width="1"/>
                <rect x="8" y="10" width="1" height="1" fill="currentColor"/>
                <rect x="20" y="6" width="2" height="12" stroke="currentColor" stroke-width="1"/>
                <rect x="20" y="12" width="2" height="6" fill="currentColor"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.AudioFile)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m19.41 7.41-4.83-4.83c-.37-.37-.88-.58-1.41-.58H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8.83c0-.53-.21-1.04-.59-1.42M15 13h-2v3.61c0 1.28-1 2.41-2.28 2.39-1.44-.02-2.56-1.39-2.13-2.91.21-.72.8-1.31 1.53-1.51.7-.19 1.36-.05 1.88.29V12c0-.55.45-1 1-1h2c.55 0 1 .45 1 1s-.45 1-1 1m-1-4c-.55 0-1-.45-1-1V3.5L18.5 9z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Tool)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12.09 2.91C10.08.9 7.07.49 4.65 1.67L8.28 5.3c.39.39.39 1.02 0 1.41L6.69 8.3c-.39.4-1.02.4-1.41 0L1.65 4.67C.48 7.1.89 10.09 2.9 12.1c1.86 1.86 4.58 2.35 6.89 1.48l7.96 7.96c1.03 1.03 2.69 1.03 3.71 0 1.03-1.03 1.03-2.69 0-3.71L13.54 9.9c.92-2.34.44-5.1-1.45-6.99"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Focus)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4m-8 7c-.55 0-1 .45-1 1v3c0 1.1.9 2 2 2h3c.55 0 1-.45 1-1s-.45-1-1-1H6c-.55 0-1-.45-1-1v-2c0-.55-.45-1-1-1m1-9c0-.55.45-1 1-1h2c.55 0 1-.45 1-1s-.45-1-1-1H5c-1.1 0-2 .9-2 2v3c0 .55.45 1 1 1s1-.45 1-1zm14-3h-3c-.55 0-1 .45-1 1s.45 1 1 1h2c.55 0 1 .45 1 1v2c0 .55.45 1 1 1s1-.45 1-1V5c0-1.1-.9-2-2-2m0 15c0 .55-.45 1-1 1h-2c-.55 0-1 .45-1 1s.45 1 1 1h3c1.1 0 2-.9 2-2v-3c0-.55-.45-1-1-1s-1 .45-1 1z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Gate)} viewBox="-2 -2 28 28" fill="currentColor">
                <path d="M19.92 12.08L12 20l-7.92-7.92l1.42-1.41l5.5 5.5V2h2v14.17l5.5-5.51zM12 20H2v2h20v-2z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Swap)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m6.14 11.86-2.78 2.79c-.19.2-.19.51 0 .71l2.78 2.79c.31.32.85.09.85-.35V16H13c.55 0 1-.45 1-1s-.45-1-1-1H6.99v-1.79c0-.45-.54-.67-.85-.35m14.51-3.21-2.78-2.79c-.31-.32-.85-.09-.85.35V8H11c-.55 0-1 .45-1 1s.45 1 1 1h6.01v1.79c0 .45.54.67.85.35l2.78-2.79c.2-.19.2-.51.01-.7"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Connected)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M17 7h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c1.65 0 3 1.35 3 3s-1.35 3-3 3h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c2.76 0 5-2.24 5-5s-2.24-5-5-5m-9 5c0 .55.45 1 1 1h6c.55 0 1-.45 1-1s-.45-1-1-1H9c-.55 0-1 .45-1 1m2 3H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h3c.55 0 1-.45 1-1s-.45-1-1-1H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h3c.55 0 1-.45 1-1s-.45-1-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Disconnected)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M14 9h2.87c1.46 0 2.8.98 3.08 2.42.31 1.64-.74 3.11-2.22 3.48l1.53 1.53c1.77-.91 2.95-2.82 2.7-5.01C21.68 8.86 19.37 7 16.79 7H14c-.55 0-1 .45-1 1s.45 1 1 1M3.51 3.51a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l2.64 2.64c-1.77.91-2.95 2.82-2.7 5.01C2.32 15.14 4.63 17 7.21 17H10c.55 0 1-.45 1-1s-.45-1-1-1H7.13c-1.46 0-2.8-.98-3.08-2.42-.31-1.64.75-3.11 2.22-3.48l2.12 2.12c-.23.19-.39.46-.39.78 0 .55.45 1 1 1h1.17l8.9 8.9c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41zM14 11l1.71 1.71c.18-.18.29-.43.29-.71 0-.55-.45-1-1-1z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Zeitgeist)}
                    viewBox="-2 -2 35 35"
                    fill="currentColor">
                <path d="M21.268,5.819c-2.263,0-4.345,0.784-5.991,2.095c-0.203,0.161-0.33,0.4-0.353,0.659c-0.022,0.259,0.063,0.516,0.236,0.709
		c0.427,0.479,0.861,1.035,1.244,1.651c0.123,0.201,0.33,0.339,0.562,0.376c0.234,0.037,0.474-0.03,0.653-0.183
		c0.984-0.832,2.258-1.333,3.646-1.333c3.116,0,5.652,2.537,5.652,5.655c0,3.121-2.536,5.656-5.652,5.656
		c-3.119,0-5.66-2.537-5.66-5.656c0-0.164-0.016-0.665-0.016-0.758c0-1.816-1.302-3.491-2.357-4.551
		c-0.265-0.265-0.513-0.493-0.723-0.672c-1.318-1.066-2.995-1.706-4.82-1.706C3.45,7.761,0,11.208,0,15.449
		c0,4.241,3.45,7.688,7.69,7.688c1.088,0,2.124-0.228,3.063-0.64c0.275-0.118,0.485-0.354,0.575-0.639
		c0.09-0.285,0.055-0.599-0.102-0.854c-0.205-0.339-0.392-0.668-0.536-0.966c-0.148-0.303-0.269-0.608-0.37-0.92
		c-0.06-0.183-0.197-0.328-0.375-0.399c-0.178-0.072-0.379-0.062-0.549,0.024c-0.512,0.269-1.092,0.418-1.708,0.418
		c-2.05,0-3.717-1.668-3.717-3.715c0-2.048,1.667-3.715,3.717-3.715c1.766,0,3.246,1.239,3.622,2.893
		c0.143,0.401,0.244,0.815,0.33,1.233c0.056,0.271,0.104,0.541,0.153,0.812c0.152,0.852,0.309,1.729,0.683,2.498
		c0.49,1.008,1.62,2.575,2.022,3.127c1.736,1.719,4.13,2.778,6.766,2.778c5.309,0,9.629-4.317,9.629-9.627
		C30.896,10.139,26.576,5.819,21.268,5.819z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Dropbox)}
                    viewBox="0 0 24 24"
                    fill="currentColor">
                <path
                    d="M17.2847 10.6683L22.5 13.9909L17.248 17.3368L12 13.9934L6.75198 17.3368L1.5 13.9909L6.7152 10.6684L1.5 7.34587L6.75206 4L11.9999 7.34335L17.2481 4L22.5 7.34587L17.2847 10.6683ZM17.2112 10.6684L11.9999 7.3484L6.78869 10.6683L12 13.9883L17.2112 10.6684ZM6.78574 18.4456L12.0377 15.1L17.2898 18.4456L12.0377 21.7916L6.78574 18.4456Z"></path>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.GoogleDrive)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M7.94037 4.14596L11.4217 10.1759L5.48201 20.4688L2 14.44L7.94037 4.14596ZM10.1161 14.44H22L18.518 20.4688H6.63537L10.1161 14.44ZM14.4589 13.4399L8.51799 3.14502H15.482L21.4229 13.4399H14.4589Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Nextcloud)} viewBox="-2 -2 28 28" fill="currentColor" stroke="none">
                <path
                    d="M12.018 6.5c-2.733 0-5.036 1.871-5.714 4.398-.591-1.273-1.872-2.165-3.354-2.165C1.318 8.733 0 10.051 0 11.685c0 1.634 1.318 2.951 2.95 2.951 1.482 0 2.763-.891 3.354-2.164.678 2.527 2.981 4.398 5.714 4.398 2.717 0 5.011-1.849 5.703-4.353.601 1.249 1.866 2.119 3.329 2.119 1.633 0 2.95-1.317 2.95-2.951 0-1.634-1.317-2.952-2.95-2.952-1.463 0-2.728.871-3.329 2.12C17.029 8.349 14.735 6.5 12.018 6.5zm0 2.245c1.659 0 2.989 1.31 2.989 2.94 0 1.63-1.33 2.94-2.989 2.94-1.658 0-2.988-1.31-2.988-2.94 0-1.63 1.33-2.94 2.988-2.94zm-9.067 2.232c.797 0 1.421.617 1.421 1.404 0 .788-.624 1.405-1.421 1.405-.798 0-1.422-.617-1.422-1.405 0-.787.624-1.404 1.422-1.404zm18.098 0c.798 0 1.422.617 1.422 1.404 0 .788-.624 1.405-1.422 1.405-.797 0-1.421-.617-1.421-1.405 0-.787.624-1.404 1.421-1.404z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Server)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19 13H5c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2M7 19c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2M19 3H5c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2M7 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Github)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 1.27a11 11 0 00-3.48 21.46c.55.09.73-.28.73-.55v-1.84c-3.03.64-3.67-1.46-3.67-1.46-.55-1.29-1.28-1.65-1.28-1.65-.92-.65.1-.65.1-.65 1.1 0 1.73 1.1 1.73 1.1.92 1.65 2.57 1.2 3.21.92a2 2 0 01.64-1.47c-2.47-.27-5.04-1.19-5.04-5.5 0-1.1.46-2.1 1.2-2.84a3.76 3.76 0 010-2.93s.91-.28 3.11 1.1c1.8-.49 3.7-.49 5.5 0 2.1-1.38 3.02-1.1 3.02-1.1a3.76 3.76 0 010 2.93c.83.74 1.2 1.74 1.2 2.94 0 4.21-2.57 5.13-5.04 5.4.45.37.82.92.82 2.02v3.03c0 .27.1.64.73.55A11 11 0 0012 1.27"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Discord)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M8.52062 13.8458C7.48059 13.8458 6.63159 12.9014 6.63159 11.7446 6.63159 10.5879 7.45936 9.64331 8.52062 9.64331 9.57123 9.64331 10.4308 10.5879 10.4096 11.7446 10.4096 12.9014 9.57123 13.8458 8.52062 13.8458ZM15.4941 13.8458C14.454 13.8458 13.604 12.9014 13.604 11.7446 13.604 10.5879 14.4328 9.64331 15.4941 9.64331 16.5447 9.64331 17.4043 10.5879 17.3831 11.7446 17.3831 12.9014 16.5553 13.8458 15.4941 13.8458ZM10.1253 4.32296 9.81655 3.76001 9.18323 3.86556C7.71915 4.10958 6.32658 4.54677 5.02544 5.14604L4.79651 5.25148 4.65507 5.46009C2.0418 9.31441 1.3258 13.1087 1.68032 16.8362L1.71897 17.2425 2.04912 17.4824C3.78851 18.7465 5.47417 19.5189 7.12727 20.0257L7.91657 20.2676 9.03013 17.5506C10.9397 18.0226 13.0592 18.0228 14.969 17.5511L16.0757 20.2683 16.8668 20.0256C18.5173 19.5193 20.2137 18.7472 21.9466 17.4811L22.2726 17.243 22.3131 16.8414C22.7491 12.5213 21.616 8.75773 19.3547 5.45652L19.2128 5.24944 18.9846 5.14504C17.6767 4.54685 16.2852 4.10981 14.8309 3.86573L14.2132 3.76207 13.8987 4.30369C13.8112 4.45445 13.7215 4.62464 13.6364 4.79687 12.5441 4.6847 11.456 4.68446 10.3726 4.79652 10.2882 4.62736 10.2025 4.4638 10.1253 4.32296ZM6.71436 16.6102C6.91235 16.7243 7.11973 16.8358 7.32557 16.9381L6.8764 18.034C5.75585 17.6259 4.61837 17.0637 3.4476 16.2557 3.22313 13.1178 3.86092 9.951 6.01196 6.68626 6.90962 6.29123 7.8535 5.98279 8.83606 5.77295 8.89631 5.89831 8.95235 6.02066 8.99839 6.12917L9.27128 6.77238 9.96259 6.67098C11.3152 6.4726 12.6772 6.47234 14.0523 6.67124L14.7424 6.77106 15.0147 6.12917C15.0621 6.01743 15.1167 5.89547 15.1743 5.77322 16.1525 5.98326 17.098 6.29212 18.0029 6.68812 19.8781 9.50857 20.8241 12.6544 20.5486 16.2552 19.3837 17.0625 18.2422 17.6249 17.1193 18.0335L16.6735 16.939C16.8799 16.8365 17.0879 16.7246 17.2865 16.6102 17.7763 16.328 18.3039 15.976 18.6402 15.6397L17.3606 14.3602C17.1969 14.5239 16.837 14.7808 16.3831 15.0423 15.9388 15.2983 15.498 15.5052 15.2164 15.5983 13.2126 16.2608 10.7883 16.2608 8.78443 15.5983 8.50285 15.5052 8.06205 15.2983 7.61772 15.0423 7.16383 14.7808 6.80392 14.5239 6.64017 14.3602L5.36065 15.6397C5.6969 15.976 6.2245 16.328 6.71436 16.6102Z"></path>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Instagram)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.LinkedIn)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.32 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.79M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Cursor)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M13.9093 12.3603L17.0007 20.8537L14.1816 21.8798L11.0902 13.3864L6.91797 16.5422L8.4087 1.63318L19.134 12.0959L13.9093 12.3603Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Compressor)} viewBox="15 15 70 70" fill="currentColor">
                <path d="M24,54H76a4,4,0,0,0,0-8H24a4,4,0,0,0,0,8Z"/>
                <path
                    d="M42.07,33.71a11.22,11.22,0,0,0,15.87,0l6.89-6.89a4,4,0,0,0-.55-6.12,4.16,4.16,0,0,0-5.27.62l-6.86,6.87a3,3,0,0,1-4.29,0l-7-7a4.06,4.06,0,0,0-5.08-.6,4,4,0,0,0-.65,6.19Z"/>
                <path
                    d="M64.18,79.37a4,4,0,0,0,.65-6.19l-6.89-6.89a11.22,11.22,0,0,0-15.87,0l-6.89,6.89a4,4,0,0,0,.55,6.12A4.16,4.16,0,0,0,41,78.68l6.86-6.87a3,3,0,0,1,4.29,0l7,7A4.06,4.06,0,0,0,64.18,79.37Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Bug)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19 8h-1.81c-.45-.78-1.07-1.45-1.82-1.96l.93-.93c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0l-1.47 1.47C12.96 5.06 12.49 5 12 5s-.96.06-1.41.17L9.11 3.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l.92.93C7.88 6.55 7.26 7.22 6.81 8H5c-.55 0-1 .45-1 1s.45 1 1 1h1.09c-.05.33-.09.66-.09 1v1H5c-.55 0-1 .45-1 1s.45 1 1 1h1v1c0 .34.04.67.09 1H5c-.55 0-1 .45-1 1s.45 1 1 1h1.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H19c.55 0 1-.45 1-1s-.45-1-1-1h-1.09c.05-.33.09-.66.09-1v-1h1c.55 0 1-.45 1-1s-.45-1-1-1h-1v-1c0-.34-.04-.67-.09-1H19c.55 0 1-.45 1-1s-.45-1-1-1m-6 8h-2c-.55 0-1-.45-1-1s.45-1 1-1h2c.55 0 1 .45 1 1s-.45 1-1 1m0-4h-2c-.55 0-1-.45-1-1s.45-1 1-1h2c.55 0 1 .45 1 1s-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Fold)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M17 16.99c-1.35 0-2.2.42-2.95.8-.65.33-1.18.6-2.05.6-.9 0-1.4-.25-2.05-.6-.75-.38-1.57-.8-2.95-.8s-2.2.42-2.95.8c-.43.22-.81.41-1.27.52-.45.1-.78.46-.78.91v.1c0 .6.56 1.03 1.14.91.74-.15 1.3-.43 1.81-.69.65-.33 1.17-.6 2.05-.6s1.4.25 2.05.6c.75.38 1.57.8 2.95.8s2.2-.42 2.95-.8c.65-.33 1.18-.6 2.05-.6.9 0 1.4.25 2.05.6.52.26 1.08.55 1.83.7.58.11 1.12-.33 1.12-.91v-.09c0-.46-.34-.82-.79-.92-.46-.1-.83-.29-1.26-.52-.75-.39-1.6-.81-2.95-.81m0-4.45c-1.35 0-2.2.43-2.95.8-.65.32-1.18.6-2.05.6-.9 0-1.4-.25-2.05-.6-.75-.38-1.57-.8-2.95-.8s-2.2.43-2.95.8c-.43.21-.81.41-1.28.52-.44.1-.77.46-.77.91v.1c0 .59.54 1.03 1.12.91.75-.15 1.31-.44 1.83-.69.65-.35 1.15-.6 2.05-.6s1.4.25 2.05.6c.75.38 1.57.8 2.95.8s2.2-.43 2.95-.8c.65-.35 1.15-.6 2.05-.6s1.4.25 2.05.6c.52.26 1.08.55 1.83.7.58.11 1.12-.33 1.12-.92v-.09c0-.46-.34-.82-.79-.92-.46-.1-.83-.29-1.26-.52-.75-.38-1.6-.8-2.95-.8m2.95-8.08c-.75-.38-1.58-.8-2.95-.8s-2.2.42-2.95.8c-.65.32-1.18.6-2.05.6-.9 0-1.4-.25-2.05-.6-.75-.37-1.57-.8-2.95-.8s-2.2.42-2.95.8c-.43.22-.81.41-1.27.52-.45.1-.78.46-.78.91v.07c0 .6.54 1.04 1.12.92.75-.15 1.31-.44 1.83-.69.65-.33 1.17-.6 2.05-.6s1.4.25 2.05.6c.75.38 1.57.8 2.95.8s2.2-.43 2.95-.8c.65-.32 1.18-.6 2.05-.6.9 0 1.4.25 2.05.6.52.26 1.08.55 1.83.7.58.11 1.12-.33 1.12-.92v-.09c0-.46-.34-.82-.79-.92-.46-.1-.83-.28-1.26-.5M17 8.09c-1.35 0-2.2.43-2.95.8-.65.35-1.15.6-2.05.6s-1.4-.25-2.05-.6c-.75-.38-1.57-.8-2.95-.8s-2.2.43-2.95.8c-.43.23-.8.42-1.26.52-.45.1-.79.46-.79.92v.09c0 .59.54 1.03 1.12.91.75-.15 1.31-.44 1.83-.69.65-.32 1.18-.6 2.05-.6s1.4.25 2.05.6c.75.38 1.57.8 2.95.8s2.2-.43 2.95-.8c.65-.32 1.18-.6 2.05-.6.9 0 1.4.25 2.05.6.52.26 1.08.55 1.83.7.58.11 1.12-.33 1.12-.91v-.09c0-.46-.34-.82-.79-.92-.46-.1-.83-.29-1.26-.52-.75-.39-1.6-.81-2.95-.81"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Magnet)} viewBox="0 0 512 512" fill="none" stroke="currentColor"
                    stroke-width="32">
                <path d="M421.83,293.82A144,144,0,0,0,218.18,90.17" stroke-miterlimit="10"/>
                <path d="M353.94,225.94a48,48,0,0,0-67.88-67.88" stroke-miterlimit="10"/>
                <line x1="192" y1="464" x2="192" y2="416" stroke-linecap="round" stroke-miterlimit="10"/>
                <line x1="90.18" y1="421.82" x2="124.12" y2="387.88" stroke-linecap="round" stroke-miterlimit="10"/>
                <line x1="48" y1="320" x2="96" y2="320" stroke-linecap="round" stroke-miterlimit="10"/>
                <path d="M286.06,158.06,172.92,271.19a32,32,0,0,1-45.25,0L105,248.57a32,32,0,0,1,0-45.26L218.18,90.17"
                      stroke-linejoin="round"/>
                <path d="M421.83,293.82,308.69,407a32,32,0,0,1-45.26,0l-22.62-22.63a32,32,0,0,1,0-45.26L353.94,225.94"
                      stroke-linejoin="round"/>
                <line x1="139.6" y1="169.98" x2="207.48" y2="237.87" stroke-linejoin="round"/>
                <line x1="275.36" y1="305.75" x2="343.25" y2="373.63" stroke-linejoin="round"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.SoundFont)} viewBox="-1 -1 26 26" fill="currentColor"
                    stroke="none">
                <path
                    d="M5.229,19.377C4.589,19.377 3.974,19.355 3.384,19.312C2.795,19.269 2.255,19.215 1.766,19.151C1.277,19.087 0.855,19.017 0.5,18.941L0.796,17.017C1.379,17.064 2.069,17.101 2.866,17.129C3.663,17.157 4.445,17.171 5.212,17.171C5.796,17.171 6.294,17.124 6.705,17.032C7.117,16.94 7.442,16.769 7.679,16.518C7.915,16.267 8.07,15.912 8.143,15.45L8.248,14.782C8.266,14.697 8.277,14.617 8.28,14.542C8.282,14.467 8.284,14.396 8.284,14.329C8.284,13.901 8.142,13.593 7.858,13.406C7.575,13.218 7.115,13.124 6.479,13.124L5.097,13.124C4.031,13.124 3.209,12.865 2.632,12.348C2.054,11.83 1.766,11.118 1.766,10.211C1.766,9.955 1.785,9.685 1.825,9.4L2.012,8.196C2.165,7.25 2.462,6.509 2.904,5.972C3.345,5.435 3.917,5.056 4.618,4.833C5.32,4.611 6.13,4.5 7.049,4.5C7.346,4.5 7.68,4.51 8.05,4.53C8.42,4.55 8.803,4.58 9.2,4.621C9.597,4.662 9.989,4.71 10.378,4.767C10.766,4.823 11.127,4.89 11.46,4.969L11.164,6.893C10.716,6.851 10.223,6.819 9.685,6.796C9.148,6.774 8.622,6.756 8.109,6.743C7.595,6.73 7.151,6.723 6.774,6.723C6.311,6.723 5.91,6.772 5.571,6.869C5.231,6.967 4.955,7.14 4.743,7.39C4.531,7.639 4.388,7.997 4.316,8.464L4.211,9.132C4.197,9.217 4.186,9.302 4.177,9.386C4.168,9.47 4.163,9.55 4.163,9.624C4.163,10.047 4.286,10.348 4.532,10.527C4.778,10.707 5.158,10.797 5.673,10.797L7.117,10.797C8.299,10.797 9.189,11.063 9.786,11.595C10.383,12.127 10.681,12.841 10.681,13.737C10.681,13.975 10.661,14.238 10.622,14.526L10.412,15.881C10.287,16.718 10.021,17.392 9.611,17.904C9.202,18.416 8.639,18.789 7.923,19.024C7.206,19.259 6.308,19.377 5.229,19.377Z"/>
                <path
                    d="M11.825,19.258L13.638,7.811C13.78,6.941 14.042,6.276 14.422,5.815C14.802,5.354 15.248,5.038 15.761,4.867C16.274,4.696 16.795,4.614 17.324,4.619C18.427,4.625 19.46,4.647 20.424,4.686C21.388,4.725 22.347,4.781 23.302,4.854L22.974,6.895L17.656,6.895C17.148,6.895 16.765,7.018 16.506,7.264C16.247,7.511 16.075,7.895 15.989,8.419L15.555,11.195L21.379,11.349L21.063,13.273L15.216,13.406L14.281,19.258L11.825,19.258Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Tidal)} viewBox="16 16 68 68" fill="currentColor" stroke="none">
                <path
                    d="M19,50a83.76,83.76,0,0,0,1.13,13.73A19.64,19.64,0,0,0,36.27,79.86a83.86,83.86,0,0,0,27.46,0A19.63,19.63,0,0,0,79.86,63.73,83.69,83.69,0,0,0,81,50a83.67,83.67,0,0,0-1.14-13.73A19.63,19.63,0,0,0,63.73,20.14a83.49,83.49,0,0,0-27.46,0A19.64,19.64,0,0,0,20.13,36.27,83.76,83.76,0,0,0,19,50ZM74.2,61.15c-.08.5-.16,1-.25,1.59A13.63,13.63,0,0,1,62.74,73.95,77.63,77.63,0,0,1,50,75a77.63,77.63,0,0,1-12.74-1.05A13.63,13.63,0,0,1,26.05,62.74c-.14-.87-.26-1.74-.38-2.61L25.53,59h8.11a8.5,8.5,0,0,0,7.14-3.77,8.64,8.64,0,0,0,1.1-2.41,14.74,14.74,0,0,1,9.5-9.59l2.44-.65-1.33,2.14a10,10,0,0,0,7.08,15.17A10.1,10.1,0,0,0,61,60H74.38ZM26.05,37.26A13.63,13.63,0,0,1,37.26,26.05a77.81,77.81,0,0,1,25.48,0,13.63,13.63,0,0,1,11.2,11.21A77.56,77.56,0,0,1,75,50c0,1.12,0,2.1,0,3l0,1H61a4.12,4.12,0,0,1-.57,0,4,4,0,0,1-.36-7.83,3.83,3.83,0,0,0,1.37-6.81C60.26,38.45,57.59,37,53,37c-6.2,0-14.46,5.7-16.89,14.18A2.45,2.45,0,0,1,33.64,53H25.07l0-1.37c0-.54,0-1.09,0-1.63A77.68,77.68,0,0,1,26.05,37.26Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Sine)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path
                    d="M16.5,21C13.5,21 12.31,16.76 11.05,12.28C10.14,9.04 9,5 7.5,5C4.11,5 4,11.93 4,12H2C2,11.63 2.06,3 7.5,3C10.5,3 11.71,7.25 12.97,11.74C13.83,14.8 15,19 16.5,19C19.94,19 20.03,12.07 20.03,12H22.03C22.03,12.37 21.97,21 16.5,21Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Triangle)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M22 12L17 22L7.1 6.04L4.24 12H2L7 2L16.9 17.96L19.76 12H22Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Sawtooth)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M11 22V6.83L2 16V13.17L13 2V17.17L22 8V10.83L11 22Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Square)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M2 2V12H4V4H11V22H22V12H20V20H13V2H2Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Dattorro)} viewBox="2 2 20 20"
                    stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"
                    stroke="currentColor"
                    fill="none">
                <path
                    d="M12 3L19.7942 7.5V15.3453C19.7942 16.0598 19.413 16.7201 18.7942 17.0774L13 20.4226C12.3812 20.7799 11.6188 20.7799 11 20.4226L5.20578 17.0774C4.58698 16.7201 4.20578 16.0598 4.20578 15.3453V7.5L12 3Z"/>
                <path d="M12 7V12L7.66986 14.5"/>
                <path d="M12 12L16.3301 14.5"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Convolver)} viewBox="0 0 24 24"
                    stroke-width="1.5" stroke-linecap="round"
                    stroke="currentColor"
                    fill="none">
                <path d="M4 20V4"/>
                <path d="M7.5 20v-9"/>
                <path d="M11 20v-6"/>
                <path d="M14.5 20v-4"/>
                <path d="M18 20v-2.5"/>
                <path d="M21 20v-1.5"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.StereoSplit)} viewBox="0 0 16 16" fill="none"
                    stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7 14c-3.311 0-6-2.689-6-6s2.689-6 6-6zM9 14c3.311 0 6-2.689 6-6s-2.689-6-6-6z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.PlayOnce)} viewBox="2 3 18 18" fill="currentColor">
                <path
                    d="M10.0858 12L5.29289 16.7929L6.70711 18.2071L12.9142 12L6.70711 5.79291L5.29289 7.20712L10.0858 12ZM17 6.00002L17 18H15L15 6.00002L17 6.00002Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.PlayRepeat)} viewBox="3.5 3 18 18" fill="currentColor">
                <path
                    d="M19.1642 12L12.9571 5.79291L11.5429 7.20712L16.3358 12L11.5429 16.7929L12.9571 18.2071L19.1642 12ZM13.5143 12L7.30722 5.79291L5.89301 7.20712L10.6859 12L5.89301 16.7929L7.30722 18.2071L13.5143 12Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.PlayAlternate)} viewBox="2 2 20 20" fill="currentColor">
                <path
                    d="M18.793 5.79285 12.5859 12 18.793 18.2071 20.2072 16.7928 15.4143 12 20.2072 7.20706 18.793 5.79285ZM5.20694 18.2072 11.414 12.0001 5.20694 5.793 3.79272 7.20721 8.58562 12.0001 3.79272 16.793 5.20694 18.2072Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Shadertoy)} viewBox="-1 -1 26 26" fill="currentColor">
                <path
                    d="M4.367,19.083C3.597,19.083 2.919,18.949 2.333,18.68C1.746,18.411 1.294,18.036 0.976,17.553C0.659,17.07 0.5,16.511 0.5,15.876C0.5,15.339 0.613,14.85 0.839,14.41C1.065,13.97 1.371,13.622 1.755,13.365C2.14,13.109 2.565,12.98 3.029,12.98C3.457,12.98 3.817,13.087 4.11,13.301C4.404,13.515 4.587,13.811 4.66,14.19C4.025,14.19 3.518,14.358 3.139,14.694C2.76,15.03 2.571,15.485 2.571,16.059C2.571,16.585 2.73,17.006 3.047,17.324C3.365,17.642 3.787,17.8 4.312,17.8C4.959,17.8 5.494,17.584 5.916,17.15C6.337,16.716 6.548,16.169 6.548,15.51C6.548,14.935 6.389,14.392 6.071,13.878C5.754,13.365 5.277,12.742 4.642,12.009C3.982,11.252 3.484,10.601 3.148,10.057C2.812,9.514 2.644,8.918 2.644,8.271C2.644,7.635 2.821,7.064 3.176,6.557C3.53,6.05 4.019,5.65 4.642,5.357C5.265,5.063 5.967,4.917 6.749,4.917C7.739,4.917 8.53,5.149 9.123,5.613C9.715,6.077 10.012,6.701 10.012,7.482C10.012,7.996 9.883,8.411 9.627,8.729C9.37,9.046 9.034,9.205 8.619,9.205C8.154,9.205 7.782,9.016 7.501,8.637C7.733,8.466 7.916,8.24 8.051,7.959C8.185,7.678 8.252,7.385 8.252,7.079C8.252,6.688 8.136,6.377 7.904,6.145C7.672,5.912 7.354,5.796 6.951,5.796C6.462,5.796 6.062,5.971 5.751,6.319C5.439,6.667 5.283,7.11 5.283,7.647C5.283,8.136 5.424,8.591 5.705,9.013C5.986,9.434 6.426,9.975 7.024,10.635C7.513,11.16 7.907,11.612 8.206,11.991C8.506,12.37 8.762,12.806 8.976,13.301C9.19,13.796 9.297,14.331 9.297,14.905C9.297,15.687 9.08,16.395 8.646,17.031C8.212,17.666 7.62,18.167 6.869,18.533C6.117,18.9 5.283,19.083 4.367,19.083ZM15.803,6.621L15.583,6.621C14.495,6.621 13.649,6.893 13.045,7.437C12.44,7.98 12.137,8.942 12.137,10.323C12.137,10.775 12.18,11.09 12.266,11.267C12.351,11.444 12.394,11.545 12.394,11.569C11.734,11.569 11.242,11.432 10.919,11.157C10.595,10.882 10.433,10.427 10.433,9.792C10.433,8.924 10.647,8.133 11.075,7.418C11.502,6.704 12.183,6.126 13.118,5.686C14.053,5.247 15.241,5.027 16.682,5.027C17.489,5.027 18.356,5.1 19.285,5.247C20.067,5.381 20.763,5.448 21.374,5.448C22.156,5.448 22.865,5.32 23.5,5.063C23.476,5.858 23.274,6.444 22.895,6.823C22.516,7.201 21.954,7.391 21.209,7.391C20.818,7.391 20.427,7.36 20.036,7.299C19.645,7.238 19.089,7.134 18.369,6.988L15.839,18.753L13.2,18.753L15.803,6.621Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Undo)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L3.71 8.71C3.08 8.08 2 8.52 2 9.41V15c0 .55.45 1 1 1h5.59c.89 0 1.34-1.08.71-1.71l-1.91-1.91c1.39-1.16 3.16-1.88 5.12-1.88 3.16 0 5.89 1.84 7.19 4.5.27.56.91.84 1.5.64.71-.23 1.07-1.04.75-1.72C20.23 10.42 16.65 8 12.5 8"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Redo)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.16 0-7.74 2.42-9.44 5.93-.32.67.04 1.47.75 1.71.59.2 1.23-.08 1.5-.64 1.3-2.66 4.03-4.5 7.19-4.5 1.95 0 3.73.72 5.12 1.88l-1.91 1.91c-.63.63-.19 1.71.7 1.71H21c.55 0 1-.45 1-1V9.41c0-.89-1.08-1.34-1.71-.71z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Shutdown)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 3c-.55 0-1 .45-1 1v8c0 .55.45 1 1 1s1-.45 1-1V4c0-.55-.45-1-1-1m5.14 2.86c-.39.39-.38 1-.01 1.39 1.13 1.2 1.83 2.8 1.87 4.57.09 3.83-3.08 7.13-6.91 7.17C8.18 19.05 5 15.9 5 12c0-1.84.71-3.51 1.87-4.76.37-.39.37-1-.01-1.38-.4-.4-1.05-.39-1.43.02C3.98 7.42 3.07 9.47 3 11.74c-.14 4.88 3.83 9.1 8.71 9.25 5.1.16 9.29-3.93 9.29-9 0-2.37-.92-4.51-2.42-6.11-.38-.41-1.04-.42-1.44-.02"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Maximizer)} viewBox="15 15 46 46" fill="currentColor">
                <path d="M18 21.704 43.926 18 58 25.407v28.89L32.815 58 18 49.111z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Volume)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M3 10v4c0 .55.45 1 1 1h3l3.29 3.29c.63.63 1.71.18 1.71-.71V6.41c0-.89-1.08-1.34-1.71-.71L7 9H4c-.55 0-1 .45-1 1m13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02M14 4.45v.2c0 .38.25.71.6.85C17.18 6.53 19 9.06 19 12s-1.82 5.47-4.4 6.5c-.36.14-.6.47-.6.85v.2c0 .63.63 1.07 1.21.85C18.6 19.11 21 15.84 21 12s-2.4-7.11-5.79-8.4c-.58-.23-1.21.22-1.21.85"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Film)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m18 4 1.82 3.64c.08.16-.04.36-.22.36h-1.98c-.38 0-.73-.21-.89-.55L15 4h-2l1.82 3.64c.08.16-.04.36-.22.36h-1.98c-.38 0-.73-.21-.89-.55L10 4H8l1.82 3.64c.08.16-.04.36-.22.36H7.62c-.38 0-.73-.21-.9-.55L5 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-.55-.45-1-1-1z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Speaker)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M5 4V20H19V4H5ZM4 2H20C20.5523 2 21 2.44772 21 3V21C21 21.5523 20.5523 22 20 22H4C3.44772 22 3 21.5523 3 21V3C3 2.44772 3.44772 2 4 2ZM12 17C13.3807 17 14.5 15.8807 14.5 14.5C14.5 13.1193 13.3807 12 12 12C10.6193 12 9.5 13.1193 9.5 14.5C9.5 15.8807 10.6193 17 12 17ZM12 19C9.51472 19 7.5 16.9853 7.5 14.5C7.5 12.0147 9.51472 10 12 10C14.4853 10 16.5 12.0147 16.5 14.5C16.5 16.9853 14.4853 19 12 19ZM12 8.5C11.1716 8.5 10.5 7.82843 10.5 7C10.5 6.17157 11.1716 5.5 12 5.5C12.8284 5.5 13.5 6.17157 13.5 7C13.5 7.82843 12.8284 8.5 12 8.5Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.NeuralAmp)} viewBox="3 3 18 18">
                <path fill="currentColor"
                      d="M10.27 20v-2.654L7 14.077V9.621q0-.669.475-1.145T8.615 8h1.231l-.5.5V4h1v4h3.308V4h1v4.5l-.5-.5h1.23q.667 0 1.142.476T17 9.62v4.457l-3.27 3.27V20z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Browse)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 6h-8l-1.41-1.41C10.21 4.21 9.7 4 9.17 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-1 12H5c-.55 0-1-.45-1-1V9c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Info)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 15c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1s1 .45 1 1v4c0 .55-.45 1-1 1m1-8h-2V7h2z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Notification)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2m6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-1.29 1.29c-.63.63-.19 1.71.7 1.71h13.17c.89 0 1.34-1.08.71-1.71z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Warning)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M4.47 21h15.06c1.54 0 2.5-1.67 1.73-3L13.73 4.99c-.77-1.33-2.69-1.33-3.46 0L2.74 18c-.77 1.33.19 3 1.73 3M12 14c-.55 0-1-.45-1-1v-2c0-.55.45-1 1-1s1 .45 1 1v2c0 .55-.45 1-1 1m1 4h-2v-2h2z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Lock)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2m-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2M9 8V6c0-1.66 1.34-3 3-3s3 1.34 3 3v2z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Code)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8.7 15.9 4.8 12l3.9-3.9c.39-.39.39-1.01 0-1.4a.984.984 0 0 0-1.4 0l-4.59 4.59c-.39.39-.39 1.02 0 1.41l4.59 4.6c.39.39 1.01.39 1.4 0s.39-1.01 0-1.4m6.6 0 3.9-3.9-3.9-3.9a.984.984 0 0 1 0-1.4c.39-.39 1.01-.39 1.4 0l4.59 4.59c.39.39.39 1.02 0 1.41l-4.59 4.6c-.39.39-1.01.39-1.4 0a.984.984 0 0 1 0-1.4"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CodeClose)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M14.5147 12L21.5858 19.0711L23 17.6569L17.3431 12L23 6.34317L21.5858 4.92896L14.5147 12ZM6.65685 12L1 17.6569L2.41421 19.0711L9.48528 12L2.41421 4.92896L1 6.34317L6.65685 12Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CompositeOverview)} viewBox="0 0 24 24" fill="currentColor">
                <rect x="2" y="2.75" width="20" height="18.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/>
                <path d="M11.12 8.5L9.25 8.5L12 4.5L14.75 8.5L12.88 8.5L12.88 19.5L11.12 19.5ZM11.12 14.57L7.59 11.48L8.82 10.06L4 9.5L5.2 14.2L6.43 12.79L11.12 16.9ZM12.88 16.9L17.57 12.79L18.8 14.2L20 9.5L15.18 10.06L16.41 11.48L12.88 14.57Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CompositeOverviewClose)} viewBox="0 0 24 24" fill="currentColor">
                <path fill-rule="evenodd" d="M4 2H20A2.75 2.75 0 0 1 22.75 4.75V19.25A2.75 2.75 0 0 1 20 22H4A2.75 2.75 0 0 1 1.25 19.25V4.75A2.75 2.75 0 0 1 4 2ZM11.12 8.5L9.25 8.5L12 4.5L14.75 8.5L12.88 8.5L12.88 19.5L11.12 19.5ZM11.12 14.57L7.59 11.48L8.82 10.06L4 9.5L5.2 14.2L6.43 12.79L11.12 16.9ZM12.88 16.9L17.57 12.79L18.8 14.2L20 9.5L15.18 10.06L16.41 11.48L12.88 14.57Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Tone3000)} viewBox="-1 -6 18 18" fill="currentColor">
                <path
                    d="M7.2999 0.188469C7.91249 0.188469 8.43591 0.303574 8.85697 0.529989C9.14482 0.684938 9.3237 0.862654 9.38865 1.05808L9.70788 2.02066V0.275746H11.2644V1.67661L13.5276 0.275746H15.3269L13.9052 1.12765H15.3269L12.7323 2.6822L15.3847 4.91409H14.3945L15.3841 5.74702H13.6162L11.8363 4.17603L11.7526 4.10203L11.659 4.15832L11.2633 4.39549V5.74702H9.70678V4.88753L9.43543 5.15063C9.33691 5.24613 9.21252 5.3353 9.06557 5.41562C8.58892 5.67682 8.00275 5.80963 7.32356 5.80963C6.68565 5.80963 6.14076 5.69137 5.70375 5.45863C5.31517 5.25182 5.09281 4.98619 5.04327 4.66997L5.03502 4.61621L5.15115 4.60673L5.50946 4.577L5.25628 4.28418C5.13849 4.14757 5.06914 4.00148 5.04327 3.83767L5.03502 3.78392L5.53368 3.74281L5.26949 3.44809C5.144 3.30768 5.07024 3.15716 5.04327 2.9864L4.97943 2.57595H3.63206V5.74766H2.07554V2.57595L0.165119 2.57595V0.277011H5.55184V0.627385L5.78466 0.507853L5.79677 0.501529C5.80007 0.499631 5.80337 0.497734 5.80667 0.496469C6.21396 0.293455 6.71593 0.190366 7.2988 0.190366M7.2988 0.00063258C6.69336 0.00063258 6.16883 0.108781 5.74063 0.321914C5.73237 0.325709 5.72466 0.330136 5.71696 0.334563V0.0872776H0V2.76568H1.91042V5.93739H3.79718V2.76568H4.84128L4.88091 3.01992C4.91338 3.22926 5.0053 3.41773 5.15446 3.5847L4.84018 3.61062L4.88091 3.87182C4.91228 4.07421 4.99924 4.25635 5.13904 4.41889L4.84018 4.44356L4.88091 4.70475C4.94035 5.08549 5.19408 5.39791 5.6344 5.63192C6.09343 5.87604 6.66199 6 7.32356 6C8.02752 6 8.63791 5.8615 9.13657 5.58765C9.29838 5.4991 9.43323 5.40171 9.54166 5.29609V5.93739H11.4284V4.51123L11.7355 4.32718L13.5601 5.93802H15.8894L14.8992 5.10509H15.8894L13.0438 2.71066L16 0.93918H14.5783L16 0.0872776H13.4852L11.4284 1.36039V0.0872776H9.54166V0.991673C9.46075 0.748182 9.2549 0.536313 8.92577 0.359228C8.4827 0.120797 7.93505 0 7.2988 0V0.00063258ZM16 0.93918H13.4852L11.4284 2.21229V0.93918H9.54166V1.84358C9.46075 1.60009 9.2549 1.38822 8.92577 1.21113C8.4827 0.9727 7.93505 0.851903 7.2988 0.851903C6.66254 0.851903 6.16883 0.960051 5.74063 1.17318C5.73237 1.17698 5.72466 1.18141 5.71696 1.18583V0.938547H0V1.93212H1.91042V5.10383H3.79718V1.93212H4.99814C4.98383 1.9688 4.97007 2.00675 4.95906 2.04533L4.88201 2.30906L6.43467 2.48108L6.22167 3.48667L7.04231 3.35196C7.23495 3.32033 7.33787 3.31591 7.38245 3.31591C7.54537 3.31591 7.66481 3.345 7.78204 3.41393C7.91469 3.49173 7.97908 3.59924 7.97908 3.74344C7.97908 3.90155 7.90423 4.02235 7.75067 4.11215C7.57564 4.21524 7.42374 4.22789 7.3109 4.22789C7.18927 4.22789 6.86618 4.22789 6.71483 3.7447L6.62621 3.46263L4.83963 3.61126L4.88036 3.87246C4.9398 4.25319 5.19353 4.56562 5.63385 4.79962C6.09288 5.04374 6.66144 5.1677 7.32301 5.1677C8.02697 5.1677 8.63736 5.0292 9.13602 4.75535C9.29783 4.66681 9.43268 4.56941 9.54111 4.46379V5.10509H11.4279V3.67893L11.735 3.49489L13.5595 5.10572H15.8888L13.0433 2.71129L15.9994 0.939813L16 0.93918ZM6.79188 2.20217C6.83977 2.00042 6.94269 1.90556 7.02084 1.86128C7.10726 1.81195 7.19147 1.79235 7.31145 1.79235C7.42373 1.79235 7.50244 1.81069 7.58445 1.85622C7.61747 1.87457 7.71875 1.93085 7.71875 2.07695C7.71875 2.22304 7.62298 2.28439 7.55088 2.32044C7.47877 2.35649 7.35328 2.40392 7.09019 2.40645L6.7473 2.39127L6.79188 2.20217ZM9.1894 2.79477C9.17895 2.78971 9.16849 2.78465 9.15803 2.77959C9.20812 2.74481 9.25435 2.70813 9.29673 2.66955C9.41617 2.5614 9.49818 2.44377 9.54221 2.31728V3.03573C9.44258 2.94276 9.3248 2.86181 9.1894 2.79414V2.79477Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.WebClap)} viewBox="2 1.5 28 28" fill="currentColor">
                <path
                    d="M11.3,14.2h1.1c-0.1,0.5-0.2,1-0.2,1.5v1.5h-0.9c-1.2,0-2.1,1-2.1,2.1c0,1.2,1,2.1,2.1,2.1s2.1-1,2.1-2.1v-3.7c0-2.9,2.3-5.2,5.2-5.2c0.2,0,0.3,0,0.5,0L16,5.2l-5.2,9C11,14.2,11.1,14.2,11.3,14.2z"/>
                <path
                    d="M23.3,17.9c-0.8,1.8-2.6,3-4.7,3h-1.1c0.1-0.5,0.2-1,0.2-1.5v-1.5h0.9c1.2,0,2.1-1,2.1-2.1c0-1.2-1-2.1-2.1-2.1c-1.2,0-2.1,1-2.1,2.1l0,3.7c0,2.9-2.3,5.2-5.2,5.2c-2.1,0-3.9-1.2-4.7-3L4,26h24L23.3,17.9z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ZoomFit)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18 4h2c1.1 0 2 .9 2 2v2c0 .55-.45 1-1 1s-1-.45-1-1V6h-2c-.55 0-1-.45-1-1s.45-1 1-1M4 8V6h2c.55 0 1-.45 1-1s-.45-1-1-1H4c-1.1 0-2 .9-2 2v2c0 .55.45 1 1 1s1-.45 1-1m16 8v2h-2c-.55 0-1 .45-1 1s.45 1 1 1h2c1.1 0 2-.9 2-2v-2c0-.55-.45-1-1-1s-1 .45-1 1M6 18H4v-2c0-.55-.45-1-1-1s-1 .45-1 1v2c0 1.1.9 2 2 2h2c.55 0 1-.45 1-1s-.45-1-1-1M16 8H8c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Copy)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M15 20H5V7c0-.55-.45-1-1-1s-1 .45-1 1v13c0 1.1.9 2 2 2h10c.55 0 1-.45 1-1s-.45-1-1-1m5-4V4c0-1.1-.9-2-2-2H9c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h9c1.1 0 2-.9 2-2m-2 0H9V4h9z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Share)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Paste)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19 2h-4.18C14.4.84 13.3 0 12 0S9.6.84 9.18 2H5c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2m-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1m6 18H6c-.55 0-1-.45-1-1V5c0-.55.45-1 1-1h1v1c0 1.1.9 2 2 2h6c1.1 0 2-.9 2-2V4h1c.55 0 1 .45 1 1v14c0 .55-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.TimeSelection)} viewBox="12 12 232 232" fill="currentColor">
                <path
                    d="M104 40a8 8 0 0 1 8-8h32a8 8 0 0 1 0 16h-32a8 8 0 0 1-8-8m40 168h-32a8 8 0 0 0 0 16h32a8 8 0 0 0 0-16m64-176h-24a8 8 0 0 0 0 16h24v24a8 8 0 0 0 16 0V48a16 16 0 0 0-16-16m8 72a8 8 0 0 0-8 8v32a8 8 0 0 0 16 0v-32a8 8 0 0 0-8-8m0 72a8 8 0 0 0-8 8v24h-24a8 8 0 0 0 0 16h24a16 16 0 0 0 16-16v-24a8 8 0 0 0-8-8M40 152a8 8 0 0 0 8-8v-32a8 8 0 0 0-16 0v32a8 8 0 0 0 8 8m32 56H48v-24a8 8 0 0 0-16 0v24a16 16 0 0 0 16 16h24a8 8 0 0 0 0-16M40 80a8 8 0 0 0 8-8V48h24a8 8 0 0 0 0-16H48a16 16 0 0 0-16 16v24a8 8 0 0 0 8 8"/>
                <rect x="72" y="72" width="112" height="32" rx="8"/>
                <rect x="72" y="112" width="112" height="32" rx="8"/>
                <rect x="72" y="152" width="112" height="32" rx="8"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallMic)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3m5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallMicOff)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M15 10.6V5c0-1.66-1.34-3-3-3-1.54 0-2.79 1.16-2.96 2.65zm3.08.4c-.41 0-.77.3-.83.71-.05.32-.12.64-.22.93l1.27 1.27c.3-.6.52-1.25.63-1.94.07-.51-.33-.97-.85-.97M3.71 3.56c-.39.39-.39 1.02 0 1.41L9 10.27v.43c0 1.19.6 2.32 1.63 2.91.75.43 1.41.44 2.02.31l1.66 1.66c-.71.33-1.5.52-2.31.52-2.54 0-4.88-1.77-5.25-4.39-.06-.41-.42-.71-.83-.71-.52 0-.92.46-.85.97.46 2.96 2.96 5.3 5.93 5.75V20c0 .55.45 1 1 1s1-.45 1-1v-2.28c.91-.13 1.77-.45 2.55-.9l3.49 3.49c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L5.12 3.56a.996.996 0 0 0-1.41 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallCamera)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l2.29 2.29c.63.63 1.71.18 1.71-.71V8.91c0-.89-1.08-1.34-1.71-.71z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallCameraOff)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M21 14.2V8.91c0-.89-1.08-1.34-1.71-.71L17 10.5V7c0-.55-.45-1-1-1h-5.61l8.91 8.91c.62.63 1.7.18 1.7-.71M2.71 2.56c-.39.39-.39 1.02 0 1.41L4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.55-.18l2.48 2.48c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L4.12 2.56a.996.996 0 0 0-1.41 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallScreen)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.89 2 2 2H1c-.55 0-1 .45-1 1s.45 1 1 1h22c.55 0 1-.45 1-1s-.45-1-1-1zm-7-3.53v-2.19c-2.78 0-4.61.85-6 2.72.56-2.67 2.11-5.33 6-5.87V7l3.61 3.36c.21.2.21.53 0 .73z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallHand)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M21.5 4c-.83 0-1.5.67-1.5 1.5v5c0 .28-.22.5-.5.5s-.5-.22-.5-.5v-8c0-.83-.67-1.5-1.5-1.5S16 1.67 16 2.5v8c0 .28-.22.5-.5.5s-.5-.22-.5-.5v-9c0-.83-.67-1.5-1.5-1.5S12 .67 12 1.5v8.99c0 .28-.22.5-.5.5s-.5-.22-.5-.5V4.5c0-.83-.67-1.5-1.5-1.5S8 3.67 8 4.5v11.41l-4.12-2.35c-.58-.33-1.3-.24-1.78.22-.6.58-.62 1.54-.03 2.13l6.78 6.89c.75.77 1.77 1.2 2.85 1.2H19c2.21 0 4-1.79 4-4V5.5c0-.83-.67-1.5-1.5-1.5"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallPhone)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m19.23 15.26-2.54-.29c-.61-.07-1.21.14-1.64.57l-1.84 1.84c-2.83-1.44-5.15-3.75-6.59-6.59l1.85-1.85c.43-.43.64-1.03.57-1.64l-.29-2.52c-.12-1.01-.97-1.77-1.99-1.77H5.03c-1.13 0-2.07.94-2 2.07.53 8.54 7.36 15.36 15.89 15.89 1.13.07 2.07-.87 2.07-2v-1.73c.01-1.01-.75-1.86-1.76-1.98"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.CallHangup)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="m4.51 15.48 2-1.59c.48-.38.76-.96.76-1.57v-2.6c3.02-.98 6.29-.99 9.32 0v2.61c0 .61.28 1.19.76 1.57l1.99 1.58c.8.63 1.94.57 2.66-.15l1.22-1.22c.8-.8.8-2.13-.05-2.88-6.41-5.66-16.07-5.66-22.48 0-.85.75-.85 2.08-.05 2.88l1.22 1.22c.71.72 1.85.78 2.65.15"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Broadcast)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M14 12c0 .74-.4 1.38-1 1.72V21c0 .55-.45 1-1 1s-1-.45-1-1v-7.28c-.6-.35-1-.98-1-1.72 0-1.1.9-2 2-2s2 .9 2 2m-3.25-5.87c-2.27.46-4.12 2.28-4.61 4.55-.4 1.86.07 3.62 1.08 4.94.35.45 1.03.47 1.43.07l.07-.07c.34-.34.34-.87.06-1.25-.68-.9-.98-2.1-.66-3.37.35-1.42 1.52-2.57 2.95-2.88C13.69 7.52 16 9.49 16 12c0 .87-.28 1.67-.76 2.32-.3.41-.29.97.07 1.33.44.44 1.17.37 1.54-.14.72-.98 1.15-2.2 1.15-3.51 0-3.72-3.39-6.65-7.25-5.87m.08-4.06c-4.53.51-8.22 4.18-8.76 8.71-.35 2.95.59 5.67 2.32 7.7.37.43 1.03.46 1.43.06l.05-.05c.35-.35.38-.92.05-1.3-1.56-1.83-2.33-4.37-1.7-7.06.7-3.01 3.18-5.39 6.22-5.97C15.53 3.18 20 7.08 20 12c0 1.96-.72 3.76-1.9 5.16-.34.4-.31.98.05 1.35.42.42 1.11.39 1.49-.07C21.11 16.7 22 14.46 22 12c0-5.91-5.13-10.62-11.17-9.93"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ChatEmpty)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 4v12H5.17L4 17.17V4zm0-2H4c-1.1 0-2 .9-2 2v15.59c0 .89 1.08 1.34 1.71.71L6 18h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ChatMessage)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2M7 9h10c.55 0 1 .45 1 1s-.45 1-1 1H7c-.55 0-1-.45-1-1s.45-1 1-1m6 5H7c-.55 0-1-.45-1-1s.45-1 1-1h6c.55 0 1 .45 1 1s-.45 1-1 1m4-6H7c-.55 0-1-.45-1-1s.45-1 1-1h10c.55 0 1 .45 1 1s-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Charts)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M6 20c1.1 0 2-.9 2-2v-7c0-1.1-.9-2-2-2s-2 .9-2 2v7c0 1.1.9 2 2 2m10-5v3c0 1.1.9 2 2 2s2-.9 2-2v-3c0-1.1-.9-2-2-2s-2 .9-2 2m-4 5c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2s-2 .9-2 2v12c0 1.1.9 2 2 2"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Vocoder)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M21.0049 2.99966C21.5572 2.99966 22.0049 3.44738 22.0049 3.99966V9.49966C20.6242 9.49966 19.5049 10.619 19.5049 11.9997C19.5049 13.3804 20.6242 14.4997 22.0049 14.4997V19.9997C22.0049 20.5519 21.5572 20.9997 21.0049 20.9997H3.00488C2.4526 20.9997 2.00488 20.5519 2.00488 19.9997V14.4997C3.38559 14.4997 4.50488 13.3804 4.50488 11.9997C4.50488 10.619 3.38559 9.49966 2.00488 9.49966V3.99966C2.00488 3.44738 2.4526 2.99966 3.00488 2.99966H21.0049Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Fullscreen)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M6 14c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1h3c.55 0 1-.45 1-1s-.45-1-1-1H7v-2c0-.55-.45-1-1-1m0-4c.55 0 1-.45 1-1V7h2c.55 0 1-.45 1-1s-.45-1-1-1H6c-.55 0-1 .45-1 1v3c0 .55.45 1 1 1m11 7h-2c-.55 0-1 .45-1 1s.45 1 1 1h3c.55 0 1-.45 1-1v-3c0-.55-.45-1-1-1s-1 .45-1 1zM14 6c0 .55.45 1 1 1h2v2c0 .55.45 1 1 1s1-.45 1-1V6c0-.55-.45-1-1-1h-3c-.55 0-1 .45-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Chain)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M17 7h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c1.65 0 3 1.35 3 3s-1.35 3-3 3h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c2.76 0 5-2.24 5-5s-2.24-5-5-5m-9 5c0 .55.45 1 1 1h6c.55 0 1-.45 1-1s-.45-1-1-1H9c-.55 0-1 .45-1 1m2 3H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h3c.55 0 1-.45 1-1s-.45-1-1-1H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h3c.55 0 1-.45 1-1s-.45-1-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Folder)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M10.59 4.59C10.21 4.21 9.7 4 9.17 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.FolderOpen)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 6h-8l-1.41-1.41C10.21 4.21 9.7 4 9.17 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-1 12H5c-.55 0-1-.45-1-1V9c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.FolderAdd)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M20 6h-8l-1.41-1.41C10.21 4.21 9.7 4 9.17 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-2 8h-2v2c0 .55-.45 1-1 1s-1-.45-1-1v-2h-2c-.55 0-1-.45-1-1s.45-1 1-1h2v-2c0-.55.45-1 1-1s1 .45 1 1v2h2c.55 0 1 .45 1 1s-.45 1-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.FolderTrash)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M17 6H22V8H20V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V8H2V6H7V3C7 2.44772 7.44772 2 8 2H16C16.5523 2 17 2.44772 17 3V6ZM18 8H6V20H18V8ZM13.4142 13.9997L15.182 15.7675L13.7678 17.1817L12 15.4139L10.2322 17.1817L8.81802 15.7675L10.5858 13.9997L8.81802 12.232L10.2322 10.8178L12 12.5855L13.7678 10.8178L15.182 12.232L13.4142 13.9997ZM9 4V6H15V4H9Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Forward)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M14.29 5.71c-.39.39-.39 1.02 0 1.41L18.17 11H3c-.55 0-1 .45-1 1s.45 1 1 1h15.18l-3.88 3.88c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0l5.59-5.59c.39-.39.39-1.02 0-1.41l-5.6-5.58c-.38-.39-1.02-.39-1.41 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Backward)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M9.7 18.3c.39-.39.39-1.02 0-1.41L5.83 13H21c.55 0 1-.45 1-1s-.45-1-1-1H5.83l3.88-3.88c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0L2.7 11.3c-.39.39-.39 1.02 0 1.41l5.59 5.59c.39.38 1.03.38 1.41 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Alternate)} viewBox="0 0 24 24" fill="currentColor"
                    fill-rule="evenodd" clip-rule="evenodd">
                <path d="M6 18h12v-3l5 4-5 4v-3H6zM18 6H6v3L1 5l5-4v3h12z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.PingPong)} viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 4H21C21.5523 4 22 4.44772 22 5V12H20V6H6V9L1 5L6 1V4ZM18 20H3C2.44772 20 2 19.5523 2 19V12H4V18H18V15L23 19L18 23V20Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Bipolar)} viewBox="1 1 14 14" fill="currentColor"
                    stroke="none">
                <path d="M7 7.337A.337.337 0 0 0 6.663 7H5.337A.337.337 0 0 1 5 6.663V5.337C5 5.151 5.151 5 5.337 5h1.326A.337.337 0 0 0 7 4.663V3.337C7 3.151 7.151 3 7.337 3h1.326c.186 0 .337.151.337.337v1.326c0 .186.151.337.337.337h1.326c.186 0 .337.151.337.337v1.326a.337.337 0 0 1-.337.337H9.337A.337.337 0 0 0 9 7.337v1.326A.337.337 0 0 1 8.663 9H7.337A.337.337 0 0 1 7 8.663zM10.663 11c.186 0 .337.151.337.337v1.326a.337.337 0 0 1-.337.337H5.337A.337.337 0 0 1 5 12.663v-1.326c0-.186.151-.337.337-.337z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Modulation)} viewBox="0 0 16 16" fill="currentColor"
                    stroke="none">
                <path d="M8,0.5C3.858,0.5 0.5,3.858 0.5,8C0.5,12.142 3.858,15.5 8,15.5C12.142,15.5 15.5,12.142 15.5,8C15.5,3.858 12.142,0.5 8,0.5M7.18,1.906L7.18,2.769C7.18,3.298 7.545,3.72 8,3.72C8.455,3.72 8.82,3.298 8.82,2.769L8.82,1.906C11.56,2.272 13.728,4.44 14.094,7.18L13.231,7.18C12.702,7.18 12.28,7.545 12.28,8C12.28,8.455 12.702,8.82 13.231,8.82L14.094,8.82C13.728,11.56 11.56,13.728 8.82,14.094L8.82,13.231C8.82,12.702 8.455,12.28 8,12.28C7.545,12.28 7.18,12.702 7.18,13.231L7.18,14.094C4.44,13.728 2.272,11.56 1.906,8.82L2.769,8.82C3.298,8.82 3.72,8.455 3.72,8C3.72,7.545 3.298,7.18 2.769,7.18L1.906,7.18C2.272,4.44 4.44,2.272 7.18,1.906ZM5.056,4.316C4.86,4.319 4.672,4.39 4.531,4.531C4.209,4.853 4.256,5.414 4.63,5.787L5.272,6.43C5.005,6.892 4.85,7.427 4.85,8C4.85,8.573 5.005,9.108 5.272,9.57L4.63,10.212C4.256,10.586 4.209,11.147 4.531,11.469C4.853,11.791 5.414,11.744 5.787,11.37L6.43,10.728C6.892,10.995 7.427,11.15 8,11.15C8.573,11.15 9.108,10.995 9.57,10.728L10.212,11.37C10.586,11.744 11.147,11.791 11.469,11.469C11.791,11.147 11.744,10.586 11.37,10.212L10.728,9.57C10.995,9.108 11.15,8.573 11.15,8C11.15,7.427 10.995,6.892 10.728,6.43L11.37,5.787C11.744,5.414 11.791,4.853 11.469,4.531C11.328,4.39 11.14,4.319 10.944,4.316C10.691,4.311 10.423,4.419 10.212,4.63L9.57,5.272C9.108,5.005 8.573,4.85 8,4.85C7.427,4.85 6.892,5.005 6.43,5.272L5.787,4.63C5.577,4.419 5.309,4.311 5.056,4.316L5.056,4.316ZM8,6.162C9.015,6.162 9.837,6.985 9.837,8C9.837,9.015 9.015,9.837 8,9.837C6.985,9.837 6.162,9.015 6.162,8C6.162,6.985 6.985,6.162 8,6.162"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ArrowRight)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M5 13h11.17l-4.88 4.88c-.39.39-.39 1.03 0 1.42s1.02.39 1.41 0l6.59-6.59c.39-.39.39-1.02 0-1.41l-6.58-6.6a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41L16.17 11H5c-.55 0-1 .45-1 1s.45 1 1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ArrowLeft)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M19 11H7.83l4.88-4.88c.39-.39.39-1.03 0-1.42a.996.996 0 0 0-1.41 0l-6.59 6.59c-.39.39-.39 1.02 0 1.41l6.59 6.59c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L7.83 13H19c.55 0 1-.45 1-1s-.45-1-1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ArrowDown)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M11 5v11.17l-4.88-4.88c-.39-.39-1.03-.39-1.42 0s-.39 1.02 0 1.41l6.59 6.59c.39.39 1.02.39 1.41 0l6.59-6.59c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0L13 16.17V5c0-.55-.45-1-1-1s-1 .45-1 1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.ArrowUp)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M13 19V7.83l4.88 4.88c.39.39 1.03.39 1.42 0s.39-1.02 0-1.41l-6.59-6.59a.996.996 0 0 0-1.41 0l-6.6 6.58c-.39.39-.39 1.02 0 1.41s1.02.39 1.41 0L11 7.83V19c0 .55.45 1 1 1s1-.45 1-1"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.SelectDown)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8.12 9.29 12 13.17l3.88-3.88c.39-.39 1.02-.39 1.41 0s.39 1.02 0 1.41l-4.59 4.59c-.39.39-1.02.39-1.41 0L6.7 10.7a.996.996 0 0 1 0-1.41c.39-.38 1.03-.39 1.42 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.SelectUp)} viewBox="0 0 24 24" fill="currentColor" stroke="none">
                <path d="M8.12 14.71 12 10.83l3.88 3.88c.39.39 1.02.39 1.41 0s.39-1.02 0-1.41L12.7 8.71a.996.996 0 0 0-1.41 0L6.7 13.3c-.39.39-.39 1.02 0 1.41.39.38 1.03.39 1.42 0"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Capture)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M6.918,6.938L11.136,7.972C11.538,8.07 11.785,8.477 11.686,8.879C11.588,9.281 11.182,9.527 10.779,9.429L6.359,8.346C5.154,8.045 4.407,6.807 4.704,5.601L5.789,1.196C5.888,0.794 6.295,0.548 6.696,0.647C7.098,0.746 7.344,1.152 7.245,1.554L6.261,5.551C7.937,4.309 9.98,3.628 12.09,3.63C17.468,3.631 21.893,8.057 21.894,13.435C21.893,18.814 17.47,23.243 12.089,23.25C6.709,23.243 2.285,18.813 2.286,13.433C2.286,13.019 2.622,12.683 3.036,12.683C3.449,12.683 3.786,13.019 3.786,13.433C3.785,17.991 7.532,21.743 12.09,21.75C16.647,21.743 20.393,17.992 20.394,13.435C20.393,8.879 16.645,5.131 12.089,5.13C10.202,5.128 8.379,5.772 6.918,6.938ZM12,11C13.38,11 14.5,12.12 14.5,13.5C14.5,14.88 13.38,16 12,16C10.62,16 9.5,14.88 9.5,13.5C9.5,12.12 10.62,11 12,11Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Signalsmith)} viewBox="-16 -18 160 160" fill="none"
                    stroke="currentColor" fill-rule="evenodd" clip-rule="evenodd" stroke-linecap="square">
                <path fill-rule="nonzero" stroke-width="9.14" stroke-opacity="0.5"
                      d="m0 105.844.61.457.609.396.61.366.609.305.61.243.64.183.609.122.61.061h.609l.61-.091.609-.122.61-.214.609-.274.61-.366.609-.426.64-.488.61-.579.609-.67.61-.701.609-.823.61-.884.609-.945.61-1.036.61-1.097.609-1.158 1.25-2.56.609-1.372.61-1.462.609-1.494.61-1.585.609-1.615.61-1.676.609-1.737.61-1.798.609-1.829.64-1.889.61-1.92.609-1.951.61-1.981.609-2.011.61-2.042 1.828-6.217 1.22-4.206.64-2.103.609-2.072.61-2.103 1.828-6.126.61-1.981.609-1.95.61-1.92.609-1.89.64-1.828.61-1.768.609-1.737.61-1.676.609-1.585.61-1.554.609-1.463.61-1.402.609-1.31.61-1.25.64-1.158.609-1.067.61-.975.61-.884.609-.823.61-.701.609-.609.61-.518.609-.396.61-.336.609-.213.64-.091.61-.031.609.092.61.182.609.305.61.396.609.488.61.579.609.67.61.793.64.884.609.944.61 1.067.609 1.128.61 1.219.61 1.31.609 1.372.61 1.432.609 1.524.61 1.585.609 1.676.64 1.706.61 1.768.609 1.829.61 1.859.609 1.92.61 1.95.609 1.981.61 2.012 1.219 4.083.64 2.073 1.219 4.205.609 2.073 1.219 4.206 1.22 4.144.609 2.042 1.219 4.023.64 1.951.61 1.92.609 1.889.61 1.859.609 1.798.61 1.737.609 1.707.61 1.646.609 1.585.61 1.523.64 1.463.609 1.372.61 1.341.609 1.249.61 1.189.609 1.127.61 1.036.609.976.61.914.61.792.609.762.64.671.61.579.609.518.61.457.609.366.61.305.609.213.61.183.609.061.61.03.64-.03.609-.122.61-.183.609-.213.61-.305.609-.335.61-.397.609-.426.61-.488 1.249-1.128.61-.609.61-.64.609-.671.61-.7 1.219-1.463.609-.762 1.829-2.377.64-.823.609-.793.61-.822 1.828-2.378 1.829-2.285.609-.701.64-.701.61-.701.609-.64 1.22-1.219.609-.549.61-.518.609-.488.61-.457.609-.426.61-.366.64-.335.609-.305.61-.274.609-.214.61-.183.609-.121.61-.092.609-.061.61-.03.609.03.64.061.61.092.609.121 1.219.366.61.244"/>
                <path fill-rule="nonzero" stroke-width="9.14"
                      d="m0 82.56.61-.244 1.219-.366.609-.121.61-.092.64-.061.609-.03.61.03.609.061.61.092.609.121.61.183.609.214.61.274.609.305.64.335.61.366.609.426.61.457.609.488.61.518.609.549 1.22 1.219.609.64.61.701.64.701.609.701 1.829 2.285 1.828 2.378.61.822.609.793.64.823 1.829 2.377.609.762 1.219 1.463.61.7.609.671.61.64.61.609.64.58.609.548.61.488.609.426.61.397.609.335.61.305.609.213.61.183.609.122.64.03.61-.03.609-.061.61-.183.609-.213.61-.305.609-.366.61-.457.609-.518.61-.579.64-.671.609-.762.61-.792.61-.914.609-.976.61-1.036.609-1.127.61-1.189.609-1.249.61-1.341.609-1.372.64-1.463.61-1.523.609-1.585.61-1.646.609-1.707.61-1.737.609-1.798.61-1.859.609-1.889.61-1.92.64-1.951 1.219-4.023.609-2.042 1.22-4.144 1.219-4.206.609-2.073 1.219-4.205.64-2.073 1.219-4.083.61-2.012.609-1.981.61-1.95.609-1.92.61-1.859.609-1.829.61-1.768.64-1.706.609-1.676.61-1.585.609-1.524.61-1.432.609-1.372.61-1.31.61-1.219.609-1.128.61-1.067.609-.944.64-.884.61-.793.609-.67.61-.579.609-.488.61-.396.609-.305.61-.182.609-.092.61.031.64.091.609.213.61.336.609.396.61.518.609.609.61.701.609.823.61.884.61.975.609 1.067.64 1.158.61 1.25.609 1.31.61 1.402.609 1.463.61 1.554.609 1.585.61 1.676.609 1.737.61 1.768.64 1.828.609 1.89.61 1.92.609 1.95.61 1.981 1.828 6.126.61 2.103.609 2.072.64 2.103 1.22 4.206 1.828 6.217.61 2.042.609 2.011.61 1.981.609 1.951.61 1.92.64 1.889.609 1.829.61 1.798.609 1.737.61 1.676.609 1.615.61 1.585.609 1.494.61 1.462.609 1.372 1.25 2.56.609 1.158.61 1.097.61 1.036.609.945.61.884.609.823.61.701.609.67.61.579.64.488.609.426.61.366.609.274.61.214.609.122.61.091h.609l.61-.061.609-.122.64-.183.61-.243.609-.305.61-.366.609-.396.61-.457"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.RecordStudio)} viewBox="0 0 24 24" fill="currentColor">
                <path
                    d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Click)} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="1.75" stroke-linecap="round">
                <path fill="currentColor" stroke="none" d="M10 10L21 14.5L16.2 15.9L20.5 20.2L19.2 21.5L14.9 17.2L13.5 22Z"/>
                <path d="M10 2.5V6M2.5 10H6M4.7 4.7L7 7M15.3 4.7L13 7M4.7 15.3L7 13"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.DoubleClick)} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="1.75" stroke-linecap="round">
                <path fill="currentColor" stroke="none" d="M10 10L21 14.5L16.2 15.9L20.5 20.2L19.2 21.5L14.9 17.2L13.5 22Z"/>
                <path d="M6 10A4 4 0 0 1 10 6M2.5 10A7.5 7.5 0 0 1 10 2.5"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.Drag)} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path fill="currentColor" stroke="none" d="M10 10L21 14.5L16.2 15.9L20.5 20.2L19.2 21.5L14.9 17.2L13.5 22Z"/>
                <path d="M5.5 1.5V9.5M1.5 5.5H9.5M4 3L5.5 1.5L7 3M4 8L5.5 9.5L7 8M3 4L1.5 5.5L3 7M8 4L9.5 5.5L8 7"/>
            </symbol>
            <symbol id={IconSymbol.toName(IconSymbol.MidSideSplit)} viewBox="0 0 16 16" fill="none"
                    stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="8" cy="8" r="3"/>
                <path d="M4 2.5a6.5 6.5 0 0 0 0 11M12 2.5a6.5 6.5 0 0 1 0 11"/>
            </symbol>
        </defs>
    </symbol>
)