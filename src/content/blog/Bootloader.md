---
title: 'Demystifying x86 boot process: writing bootloader from scratch'
description: 'A BIOS bootloader written to understand the x86 boot process'
pubDate: 2026-12-31
tags: ['x86', 'assembly', 'osdev' ]
---

## 1. What does the bootloader do?
The bootloader  does the following tasks:
- Loading the kernel into memory
- Provide the kernel with some extra information needed to work(eg. address space map, video modes)
- Switch to [protected mode](https://wiki.osdev.org/Protected_Mode)
- Transfer control to the kernel


## 2. Boot Modes
### 2.1 16-bit Mode
This is the mode the CPU starts in, 16-bit [real mode](https://wiki.osdev.org/Real_Mode). Real mode was the first x86 mode design and all x86 processors begin in real mode to maintain backwards compatibility.
	All general purpose registers are 16-bit wide and the bootloader has access to [BIOS interrupts](https://wiki.osdev.org/BIOS).

### 2.2 32-bit Mode
Once a [Global Descriptor Table](https://wiki.osdev.org/Global_Descriptor_Table) and control-register flags are setup, the CPU enters 32-bit [protected mode](https://wiki.osdev.org/Protected_Mode). 
	BIOS interrupts are disabled, registers expand to 32-bits and privilege levels(ring-0 to ring-3) come into existence.

### 2.3 64-bit Mode
After Physical Address Extension and multi-level paging(4 to 5 level paging) has been setup, the CPU enters 64-bit [long mode](https://wiki.osdev.org/X86-64).
	The general purpose registers are extended to 64-bits and additional eight integer registers(r8-r15) and eight SSE registers(XMM8-XMM15) are added to the CPU. Long mode also includes a **compatibility mode** that allows legacy 32-bit code to run alongside 64-bit code.

## 3. The first few steps
The first thing an x86 CPU runs after powering on is the BIOS. BIOS then performs a POST: Power On Self Test which is a series of diagnostics that detect if any hardware components are non-functional. 
	If the POST completes without any errors, BIOS looks for the boot device which can be floppy, hard-drive, USB, network in whatever boot order has been set. Then it looks for the boot signature or a magic number which must be `0x55 0xAA`(little endian for 0xAA55). If the boot signature is found, BIOS loads the first 512 bytes to `0x7C00` which is hardcoded into BIOS.

## 4. Master Boot Record(MBR)
This is the boot sector of the hard disk that the BIOS loads and runs when it boots a hard disk. 
Let's look at the `mbr.asm`:

```asm
[bits 16]
```

When the CPU powers on, it starts in 16-bit real mode. Since the mbr is the first program that is run after the firmware, it needs to contain 16-bit code. This line tells the assembler(NASM) to generate 16-bit code.

```asm
org 0x7c00
```

The `org` is an assembler directive that tells the assembler to calculate label offsets and memory addresses as if the assembled code starts at the address `0x7c00`. Without this, all the memory references would be wrong. The offsets are calculated based on the org address.

```asm
xor ax, ax
mov ds, ax

```

Clears the `ax` register and then sets the Data Segment(ds) to 0x0000. This is needed because the BIOS does not initialise the value in DS when jumping to 0x7c00. This ensures that memory offsets resolve to the correct physical address rather than a leftover BIOS segment value.

```asm
mov es, ax
```

Sets the Extra Segment(es) to 0x0000 so that the string/memory instructions such as BIOS disk read buffers(which uses `ES:BX`) have a known segment base.

```asm
mov ss, ax
```

Sets the Stack Segment(ss) to 0x0000 so that the stack pushes and pops  relative to 0x0000

```asm
mov bp, 0x900
mov sp, bp
```

These lines initialise the Base Pointer and Stack Pointer. The Base Pointer(`bp`) establishes a reference point for the stack. Both are set to `0x900` because the stack grows downward. This gives the stack a space starting from `0x900` down to where the BIOS data ends(around `0x500`).

```asm
kernel_offset equ 0x1000
```

Now we load our kernel to address `0x1000` which is far enough from the BIOS data area(`0x500`) and far enough from the bootloader(which ends at `0x7e00`). 

```asm
mov [boot_drive_number], dl
```

As mentioned in the section [3. The first few steps](#3.%20The%20first%20few%20steps), when the BIOS finds the boot drive and loads the first first 512 bytes to `0x7c00`, it also saves the boot drive number in the `dl` register. We save this number immediately before any of the code clobbers the register because we need this number to read more sectors from the boot drive.

```asm
call load_kernel
call enable_a20
call switch_32bit
```

Once the reference and the stack has been set and initilaised, we can safely load more code from the disk(which is our tiny kernel) and then switch to 32-bit mode.

```asm
jmp $
```

This has no functional use. It just creates an infinite loop if some error occurs in the code thus far. The `$` is the current address, so if we get here(which would only happen if something goes wrong), the program keeps jumping to the current address.

```asm
load_kernel:
    mov bx, kernel_offset
    mov dh, 2
    mov dl, [boot_drive_number]
    call disk_load
    ret

```

This sets up the parameters for disk_load and calls it.  The `bx` register is the Base Register which holds the address handed over to it by kernel_offset(the address 0x1000 from before), `dh` holds the number of sectors which in this case is 2. If our kernel was bigger, we would load more sectors. Then we move the boot drive number which we had previously saved back in the `dl` register and call disk_load.

```asm
%include 'src/disk.asm'
%include 'src/a20.asm'
%include 'src/gdt.asm'
%include 'src/switch_32bit.asm'
```

The assembler(NASM) directly copy-pastes the contents of these files at this point in the code.

```asm
[bits 32]

BEGIN_32BIT:
    call kernel_offset
    jmp $

```

Now we switch to 32-bit mode. The `[bits 32]` directive tells the assembler to generate 32-bit code. And then we call the kernel which we loaded at 0x1000 and in case things go awry, we loop forever which acts as a signal that something is wrong with the code.

```asm
boot_drive_number db 0
```

Reserves one byte of space for the boot drive number and initialises it by '0'. `db` here means "define byte".

```asm
times 510 - ($-$$) db 0
```

This line pads the binary to 510 bytes(not 512 because two bytes are reserved for the boot signature). `$` is the current address and `$$` is the start of the section. So this calculates the remaining space left until we reach 510 bytes and then pads the rest of the bytes with zeroes because the BIOS loads the first 512 bytes.

```asm
dw 0xAA55                    
```

The two byte boot signature or the magic number. `dw` stands for "define word" and a word is 2 bytes long. The BIOS needs this number to identify the drive as a boot drive. 


## 5. BIOS interrupts and disk reads
You might have realised this by now but we do not have access to any abstractions like syscalls. Because there is no other program running, we have to rely completely on BIOS for the things we need to get done which also includes reading more sectors from the disk. 

This is where [BIOS interrupts or BIOS functions](https://wiki.osdev.org/BIOS#BIOS_functions) come to the rescue. These allow us to read sectors from the disk which is used by the `disk.asm` file:

```asm
disk_load:
    pusha
    push dx
```

The `pusha` instruction saves the values of all the general-purpose registers by pushing all of their values on to the stack at once.

```asm
    mov ah, 0x02
```

The function 0x02 of the interrupt 0x13 is for reading disk sectors. The function values must go inside the `ah` register. This is similar to syscalls(here, 0x02 is for reading sectors and 0x03 for writing sectors)

```asm
mov al, dh
```

Number of sectors to read. In the mbr.asm file, we moved 2 inside the `dh` register and now we move the number of disk sectors inside the `al` register which is where the BIOS expects it.

```asm
mov cl, 0x02
```

The sector number to start reading from(2 here). The sector number start at 1, which is where our boot sector is and sector 2 is where our kernel starts.

>[!Note]
>Actually in most modern disks, the first sector starts at 0 because they use the LBA(Logical Block Addressing) scheme. This blog(and the associated code) assumes an older addressing method called CHS(Cylinder-Head-Sector) where the first sector starts at 1. [Quick read here](https://benkixmiller.com/2023/10/08/chs-vs-lba-addressing/)

```asm
mov ch, 0x00
mov dh, 0x00
```

cylinder 0, head 0 and increment from there as we read the sectors.

```asm
int 0x13
```

SYS- BIOS call!!!
This reads from the disk into memory at `es:bx`. `bx` holds the kernel_offset(which is 0x1000) and es has been set to 0 at the start of the `mbr.asm`, so `es:bx` is just 0x1000

```asm
jc disk_error
```

jc -> jump if the carry flag is set. If an error occurs, the BIOS sets the carry flag and we can use it to jump to an error handler which as you might have already guessed, is an infinite loop.

```asm
pop dx
cmp al, dh
jne sector_error
```

The `dh` register held the number of disk sectors we wanted to read but you can't push 8-bit wide registers on to the stack. Consequently, you can't pop into an 8-bit wide register from the stack either. So we pop into dx(16-bits) and then compare it with the `al` register which is where the BIOS returns the number of sectors read. If the numbers don't match, we jump to an error handler(you know the drill by now).

```asm
popa
ret
```

Pop all the general-purpose registers from the stack and return. If we have made it to here, the kernel is loaded onto the memory.

## 6. Switching to protected mode
Protected mode is the main operating mode of modern intel processors. This enables strict memory and hardware I/O protection as well as restricts available instruction set by using privilege rings.

Before entering protected mode and giving the control to the kernel. We must do the following things:
- enable A20
- Load a GDT

### 6.1 Enabling A20
This is another one of the things that's present due to purely historical reasons and preserve backward compatibility. When the IBM-AT (Intel 286) was introduced, it was able to access up to sixteen megabytes of memory (instead of the 1 MByte of the 8086). But to remain compatible with the 8086, a quirk in the 8086 architecture (memory wraparound) had to be duplicated in the AT. To achieve this, the A20 line on the address bus was disabled by default. 

But if we want to access memory addresses above 1MiB, we need a20 address line enabled. In real mode, memory addresses work like this: segment:offset. You have a 16-bit segment register and a 16-bit offset. The actual physical address is (segment << 4) + offset. This lets you address 1MB of memory (20 bits) with 16-bit registers. 


```asm
get_a20_state:
	pushf
	push si
	push di
	push ds
	push es
	cli

```

Saves flags and the registers we are about to use (`SI`, `DI`, `DS`, `ES`), then clears interrupts (`cli`) so an interrupt handler doesn't touch our test addresses while we check them.


```asm
	mov ax, 0x0000
	mov ds, ax
	mov si, 0x0500

	not ax
	mov es, ax
	mov di, 0x0510

```

Sets `DS:SI` to `0x0000:0x0500` (physical address `0x500`, right above the BIOS Data Area) and `ES:DI` to `0xFFFF:0x0510` (`(0xFFFF << 4) + 0x0510 = 0x100500`, which is `1 MiB + 0x0500` when A20 is enabled). Using `not ax` flips `0x0000` into `0xFFFF` cleanly.

```asm
	mov al, [ds:si]
	mov byte [.BufferBelowMB], al
	mov al, [es:di]
	mov byte [.BufferOverMB], al

```

Reads the original byte at both locations and saves them into `.BufferBelowMB` and `.BufferOverMB` so we don't permanently overwrite whatever memory was there.

```asm
	mov ah, 1
	mov byte [ds:si], 0
	mov byte [es:di], 1
	mov al, [ds:si]
	cmp al, [es:di]
	jne .exit
	dec ah

```

Assumes A20 is enabled (`ah = 1`), writes `0` to `[ds:si]` (`0x000500`) and `1` to `[es:di]` (`0x100500`), then reads `[ds:si]` back and compares it against `[es:di]`. If A20 is disabled, writing `1` to `0x100500` wraps around and overwrites `0x000500` with `1`, making both bytes equal (`je`) so we decrement `ah` to `0`.

```asm
.exit:
	mov al, [.BufferBelowMB]
	mov [ds:si], al
	mov al, [.BufferOverMB]
	mov [es:di], al
	shr ax, 8
	pop es
	pop ds
	pop di
	pop si
	popf
	ret

	.BufferBelowMB:	db 0
	.BufferOverMB:	db 0

```

Restores the original bytes at both memory addresses and shifts `AX` right by 8 bits (`shr ax, 8`) so the value from `AH` (`1` if enabled, `0` if disabled) ends up in `AL` / `AX`. Then it pops the saved registers and flags and returns.



```asm
query_a20_support:
	push bx
	clc

	mov ax, 0x2403
	int 0x15
	jc .error

	test ah, ah
	jnz .error

	mov ax, bx
	pop bx
	ret

.error:
	stc
	pop bx
	ret

```

Calls BIOS interrupt `0x15` with `AX = 0x2403` to query A20 support flags. If the carry flag is set (`jc`) or `AH` is non-zero (`jnz`), the call wasn't supported or failed, so we jump to `.error`, set the carry flag (`stc`), restore `BX`, and return. Otherwise, BIOS returns capability bits in `BX`, which we copy into `AX` before returning.


```asm
enable_a20_keyboard_controller:
	pushf
	cli

	call .wait_io1
	mov al, 0xad
	out 0x64, al

```

Saves the flags, disables interrupts, waits until the keyboard controller input buffer is ready (`.wait_io1`), and sends command `0xAD` to port `0x64` to temporarily disable the first PS/2 (keyboard) port while we talk to the controller.

```asm
	call .wait_io1
	mov al, 0xd0
	out 0x64, al

	call .wait_io2
	in al, 0x60
	push ax

```

Sends command `0xD0` to port `0x64` to ask the controller for its output port byte, waits for data to become available (`.wait_io2`), reads the byte from data port `0x60` into `AL`, and pushes `AX` onto the stack.

```asm
	call .wait_io1
	mov al, 0xd1
	out 0x64, al

	call .wait_io1
	pop ax
	or al, 2
	out 0x60, al

```

Sends command `0xD1` to port `0x64` to tell the controller we are about to write a new output port byte, pops `AX`, sets bit `1` (`or al, 2`, the A20 gate bit), and writes it to port `0x60`.

```asm
	call .wait_io1
	mov al, 0xae
	out 0x64, al

	call .wait_io1
	popf
	ret

```

Re-enables the keyboard port with command `0xAE` on port `0x64`, waits for the controller to finish accepting the command, restores the saved flags (`popf`), and returns.

```asm
.wait_io1:
	in al, 0x64
	test al, 2
	jnz .wait_io1
	ret

.wait_io2:
	in al, 0x64
	test al, 1
	jz .wait_io2
	ret

```

`.wait_io1` polls status port `0x64` until bit `1` (input buffer full) is clear (`0`), meaning we can write a command/byte. `.wait_io2` polls status port `0x64` until bit `0` (output buffer full) is set (`1`), meaning a byte is ready to read from port `0x60`.



```asm
enable_a20:
	clc
	pusha
	mov bh, 0
	mov bl, 0

	call get_a20_state
	jc .fast_gate

	test ax, ax
	jnz .done

```

Clears the carry flag and saves all general-purpose registers with `pusha`. Uses `bh` as a flag to track whether we already tried the keyboard controller, and `bl` to store queried support bits. First it calls `get_a20_state`—if A20 is already enabled (`ax != 0`), it jumps straight to `.done`.

```asm
	call query_a20_support
	jc .bios_int
	mov bl, al

	test bl, 1
	jnz .keyboard_controller

	test bl, 2
	jnz .fast_gate

```

Calls `query_a20_support` to see what A20 mechanisms the BIOS reports. If that fails (`jc`), we fall through to `.bios_int`; if it succeeds, we save the support bits in `bl` and jump to the reported method if bit `0` (keyboard controller) or bit `1` (port `0x92`) is set.

```asm
.bios_int:
	mov ax, 0x2401
	int 0x15
	jc .fast_gate
	test ah, ah
	jnz .failed
	call get_a20_state
	test ax, ax
	jnz .done

```

Tries the standard BIOS A20 enable call (`int 0x15`, `AX = 0x2401`). If the BIOS call isn't supported (`jc`), it tries `.fast_gate`; if BIOS returns an error status in `AH` (`jnz`), it jumps to `.failed`; otherwise it re-checks `get_a20_state` and finishes if A20 is now enabled.

```asm
.fast_gate:
	in al, 0x92
	test al, 2
	jnz .done

	or al, 2
	and al, 0xfe
	out 0x92, al

	call get_a20_state
	test ax, ax
	jnz .done

	test bh, bh
	jnz .failed

```

Reads system control port `0x92` (Fast A20). If bit `1` is already set, we jump to `.done`; otherwise we set bit `1` (`or al, 2`) and clear bit `0` (`and al, 0xfe`, avoiding an accidental fast CPU reset) before writing back to port `0x92`. After re-checking `get_a20_state`, if A20 is still off and we already tried the keyboard controller (`bh != 0`), we give up at `.failed`.

```asm
.keyboard_controller:
	call enable_a20_keyboard_controller
	call get_a20_state
	test ax, ax
	jnz .done

	mov bh, 1

	test bl, 2
	jnz .fast_gate
	jmp .failed

.failed:
	stc

.done:
	popa
	ret
```

Calls `enable_a20_keyboard_controller` and checks `get_a20_state`. If still disabled, marks `bh = 1` so we don't loop back into the keyboard controller, tries `.fast_gate` if bit `2` of `bl` indicated port `0x92` support, or otherwise sets the carry flag at `.failed` (`stc`) before restoring registers with `popa` and returning.

### 6.2 Loading GDT(Global Descriptor Table)
A GDT is a binary data structure that defines memory segments and their rules such as base address, segment limit, privilege level and access rights.

This gives you: - **Memory protection** - Segments can be marked as read-only, executable, etc. - **Privilege levels** - Ring 0 (kernel) vs Ring 3 (user programs) - **More address space** - Base can be 32-bit, limit can be up to 4GB.

```asm
gdt_start:
    dq 0x0
```

The first entry must be null. This is a requirement so that in case you use an unitialised segment register, you get a clear error instead of a random behaviour.

```asm
gdt_code:
    dw 0xffff     ;segment length, bits 0-15
    dw 0x0        ;segment base, bits 0-15
    db 0x0        ;segment base, bits 16-23
    db 10011010b  ;access byte
    db 11001111b  ;flags (4 bits) + segment length, bits 16-19
    db 0x0        ;Base address, bits 24-31
```

A GDT entry is 8 bytes(2 words and 4 bytes). 

Breakdown of the access byte:

```asm
1    --> present(segment is valid and is present in memory)
00   --> Privilege(00 means ring 0, 10 is ring 3)
1    --> Descriptor type(must be 1 for user/code/data segment)
1    --> Code Segment(1=executable, 0=data)
0    --> Non-Conforming(executes only at defined privilege level)
1    --> Readable(for code) / Writeable(for data)
0    --> Accessed bit(set by CPU when segment is accessed)
b    --> Represents binary(base 2)
```

Breakdown of the flag byte:

```asm
1    --> Granularity(1=limit is in 4KiB blocks)
1    --> Size(1=default 32-bit operand size, 0=16-bit)
0    --> Mode(0=32-bit protected mode, 1=64-bit long mode)
0    --> Available(for OS use)
1111 --> Limit bits 16-19
b    --> Binary
```

```asm
gdt_descriptor:
    dw gdt_end - gdt_start - 1
    dd gdt_start
```

This is the gdt descripter that we load using `lgdt`. The CPU needs this to know where the GDT is and how big it is. This is 6-bytes: 2-byte size(calculated by gdt_end - gdt_start -1, dw = define word) and 4-byte address(points to gdt_start, dd = define double word)

```asm
CODE_SEG equ gdt_code - gdt_start
DATA_SEG equ gdt_data - gdt_start
```

These calculate the offsets of our code segment and the data segment.

### 6.3 Enabling protected mode
Now we can switch to protected mode. Let's look at `switch_32bit.asm`:

```asm
[bits 16]

switch_32bit:
    cli
```

BIOS interrupts don't work in protected mode, but if an interrupt fires during the transition then it may cause an instant crash or triple fault(CPU reset). To prevent such scary things from happening we (cl)ear (i)nterrupts.

```asm
	lgdt [gdt_descriptor]
```

Load the GDT before making the switch

```asm
    mov eax, cr0
    or eax, 0x1
    mov cr0, eax

```

The Control Register(cr) contains a bunch of flags. Bit 0 is the PE(Protection Enable). We read the cr0, flip only the PE bit and then write it back. The instant this code gets executed, we enter the protected mode(32-bits).

```asm
    jmp CODE_SEG:init_32bit
```

This is a far jump. It does two things:

1. Loads `CS` (code segment) with `CODE_SEG`, making the CPU actually start using our GDT .
2. Flushes the instruction pipeline.


```asm
[bits 32]

init_32bit:
    mov ax, DATA_SEG
    mov ds, ax
    mov ss, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
```

Load all the segment registers with our data segment so that memory access works correctly.

```asm
    mov ebp, 0x90000
    mov esp, ebp
```

Set up a new bigger stack because registers have grown bigger and we might need more stack space for complex tasks.

```asm
call BEGIN_32BIT
```

Jump back to mbr which calls the kernel.

## 7. The kernel

```asm
void main () { 
    char* video = (char*) 0xb8000;
    *video = 'X';
}
```

A simple kernel. It writes a character 'X' on the screen.
![](../images/boot.png)




## 8. The memory map
```asm
0x00000 - 0x003FF   Real Mode IVT (Interrupt Vector Table) - unused in protected mode
0x00400 - 0x004FF   BIOS Data Area
0x00500 - 0x006FF   Free (can use for bootloader data)
0x00700 - 0x008FF   Free
0x00900 - 0x00900   Our bootloader stack (grows down from here)
0x007C00 - 0x007DFF Our MBR (loaded by BIOS)
0x007E00 - 0x00FFF  Free
0x01000 - 0x01FFF   Our kernel (loaded by MBR)
0x02000 - 0x7FFFF   Free (conventional memory)
0x80000 - 0x9FFFF   Extended memory (free)
0xA0000 - 0xBFFFF   Video memory
0xC0000 - 0xFFFFF   BIOS ROM
```



The source code can be found [here](https://github.com/x0r1t/bootloader)
