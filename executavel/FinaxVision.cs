// Finax Vision - abridor do sistema com um clique.
// 1. Se o servidor ainda não está no ar, liga o servidor (node server/index.js) escondido, sem janela de terminal.
// 2. Abre o sistema numa aba comum do Chrome do usuário (sem Chrome, no navegador padrão).
// O servidor continua ligado em segundo plano depois que o abridor termina; o próximo clique só abre outra aba.
// Compilar com executavel\compilar.cmd (usa o compilador C# que já vem no Windows). Escrito em C# 5 por causa desse compilador.
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Finax Vision")]
[assembly: AssemblyProduct("Finax Vision")]
[assembly: AssemblyDescription("Abre o Finax Vision")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

static class Abridor
{
    const string Endereco = "http://localhost:3210/";
    const string Teste = "http://127.0.0.1:3210/api/empresa";
    const string Titulo = "Finax Vision";

    [STAThread]
    static int Main()
    {
        string pasta = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        // o executável pode estar na raiz do projeto ou dentro da pasta "executavel"
        if (!File.Exists(Path.Combine(pasta, "server\\index.js")))
        {
            string acima = Path.GetDirectoryName(pasta);
            if (acima != null && File.Exists(Path.Combine(acima, "server\\index.js"))) pasta = acima;
        }
        if (!File.Exists(Path.Combine(pasta, "server\\index.js")))
        {
            Erro("Não encontrei os arquivos do sistema (server\\index.js) junto deste programa.\n\nDeixe o \"Finax Vision.exe\" dentro da pasta do projeto.");
            return 1;
        }

        Process servidor = null;
        if (!Responde())
        {
            servidor = LigarServidor(pasta);
            if (servidor == null) return 1;
            DateTime limite = DateTime.Now.AddSeconds(40);
            while (!Responde())
            {
                if (servidor.HasExited)
                {
                    Erro("O servidor do Finax Vision não conseguiu iniciar.\n\nVerifique se o Node.js está instalado. Os detalhes ficam em dados\\servidor.log.");
                    return 1;
                }
                if (DateTime.Now > limite)
                {
                    Desligar(servidor);
                    Erro("O servidor do Finax Vision demorou demais para responder.\n\nOs detalhes ficam em dados\\servidor.log.");
                    return 1;
                }
                Thread.Sleep(250);
            }
        }

        AbrirNoNavegador();
        return 0;
    }

    static bool Responde()
    {
        try
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(Teste);
            req.Proxy = null;
            req.Timeout = 1500;
            using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                return resp.StatusCode == HttpStatusCode.OK;
        }
        catch (Exception) { return false; }
    }

    static Process LigarServidor(string pasta)
    {
        string dados = Path.Combine(pasta, "dados");
        Directory.CreateDirectory(dados);
        ProcessStartInfo info = new ProcessStartInfo();
        info.FileName = Environment.GetEnvironmentVariable("ComSpec") ?? "cmd.exe";
        // a saída do servidor vai para dados\servidor.log (sobrescrito a cada abertura)
        info.Arguments = "/d /c node server\\index.js > \"dados\\servidor.log\" 2>&1";
        info.WorkingDirectory = pasta;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.WindowStyle = ProcessWindowStyle.Hidden;
        try { return Process.Start(info); }
        catch (Exception ex)
        {
            Erro("Não consegui ligar o servidor do Finax Vision.\n\n" + ex.Message);
            return null;
        }
    }

    static void AbrirNoNavegador()
    {
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] chromes = {
            Path.Combine(pf, "Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(pf86, "Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(local, "Google\\Chrome\\Application\\chrome.exe")
        };
        // aba comum no Chrome de sempre (se ele já estiver aberto, entra como nova aba na janela atual)
        foreach (string chrome in chromes)
        {
            if (!File.Exists(chrome)) continue;
            try
            {
                ProcessStartInfo info = new ProcessStartInfo(chrome, Endereco);
                info.UseShellExecute = false;
                Process.Start(info);
                return;
            }
            catch (Exception) { }
        }
        try { Process.Start(Endereco); } catch (Exception) { Erro("Abra no navegador: " + Endereco); }
    }

    static void Desligar(Process servidor)
    {
        try
        {
            if (servidor.HasExited) return;
            // encerra o cmd e o node que ele abriu
            ProcessStartInfo info = new ProcessStartInfo("taskkill", "/PID " + servidor.Id + " /T /F");
            info.UseShellExecute = false;
            info.CreateNoWindow = true;
            using (Process p = Process.Start(info)) p.WaitForExit(10000);
        }
        catch (Exception) { }
    }

    static void Erro(string texto)
    {
        MessageBox.Show(texto, Titulo, MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }
}
